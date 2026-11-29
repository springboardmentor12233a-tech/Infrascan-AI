"""
backend/tests/test_auth_and_security.py – Unit & Integration Tests for B1:
- Refresh Tokens & Token Rotation
- Session Management (List & Revoke Sessions, Logout)
- Password Reset Flow (Forgot & Reset Password)
- Brute Force Rate Limiting & Account Lockout
- Google OAuth2 Authentication (Config Status & Token Provisioning)
- Administrator Audit Log Viewer (Role Authorization & Filters)
- Security Headers & Request ID Middleware
"""

import pytest
from datetime import datetime, timedelta
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
import app.models
from app.main import app
from app.models.role import Role
from app.models.user import User
from app.models.user_session import UserSession
from app.models.audit_log import AuditLog
from app.services.seed import seed_roles

SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"

test_engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestSession = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


@pytest.fixture(scope="module", autouse=True)
def setup_test_db():
    Base.metadata.create_all(bind=test_engine)
    db = TestSession()
    seed_roles(db)
    db.close()
    yield
    Base.metadata.drop_all(bind=test_engine)


@pytest.fixture
def db():
    session = TestSession()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def client(db):
    def override_get_db():
        try:
            yield db
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def create_user_with_role(client: TestClient, db, role_name: str, email: str, password: str = "Password123!"):
    role = db.query(Role).filter(Role.name == role_name).first()
    client.post("/auth/register", json={
        "email": email,
        "password": password,
        "full_name": f"User {role_name}",
        "role_id": role.id if role else 1
    })


# ── 1. Security Headers & Request ID ──────────────────────────────────────────

def test_security_headers_and_request_id(client: TestClient):
    res = client.get("/health")
    assert res.status_code == 200
    assert "x-request-id" in res.headers
    assert res.headers["x-content-type-options"] == "nosniff"
    assert res.headers["x-frame-options"] == "DENY"
    assert res.headers["x-xss-protection"] == "1; mode=block"


# ── 2. Refresh Tokens & Session Management ─────────────────────────────────────

def test_refresh_token_and_session_management(client: TestClient, db):
    email = "session_user@test.com"
    pwd = "SessionPassword123!"
    create_user_with_role(client, db, "Civil Engineer", email, pwd)

    # Login 1
    login_res = client.post("/auth/login", data={"username": email, "password": pwd})
    assert login_res.status_code == 200
    tokens = login_res.json()
    assert "access_token" in tokens
    assert "refresh_token" in tokens
    refresh_token = tokens["refresh_token"]
    access_token = tokens["access_token"]

    # Refresh token exchange
    refresh_res = client.post("/auth/refresh", json={"refresh_token": refresh_token})
    assert refresh_res.status_code == 200
    new_tokens = refresh_res.json()
    assert "access_token" in new_tokens

    # List active sessions
    sess_res = client.get("/auth/sessions", headers={"Authorization": f"Bearer {access_token}"})
    assert sess_res.status_code == 200
    sessions = sess_res.json()
    assert len(sessions) >= 1
    sid = sessions[0]["session_id"]

    # Revoke session
    revoke_res = client.delete(f"/auth/sessions/{sid}", headers={"Authorization": f"Bearer {access_token}"})
    assert revoke_res.status_code == 200

    # Refresh with revoked session should now fail
    bad_refresh = client.post("/auth/refresh", json={"refresh_token": refresh_token})
    assert bad_refresh.status_code == 401


# ── 3. Brute-Force Rate Limiting & Account Lockout ─────────────────────────────

def test_brute_force_lockout(client: TestClient, db):
    email = "lockout_target@test.com"
    pwd = "TargetPassword123!"
    create_user_with_role(client, db, "Civil Engineer", email, pwd)

    # 4 bad attempts
    for _ in range(4):
        bad_res = client.post("/auth/login", data={"username": email, "password": "WrongPassword!"})
        assert bad_res.status_code == 401

    # 5th bad attempt triggers lockout
    bad_res_5 = client.post("/auth/login", data={"username": email, "password": "WrongPassword!"})
    assert bad_res_5.status_code == 401

    # 6th attempt (even with correct password) must return 429 Too Many Requests
    locked_res = client.post("/auth/login", data={"username": email, "password": pwd})
    assert locked_res.status_code == 429
    assert "temporarily locked" in locked_res.json()["detail"].lower()


# ── 4. Password Reset Flow ────────────────────────────────────────────────────

def test_password_reset_flow(client: TestClient, db):
    email = "reset_user@test.com"
    old_pwd = "OldPassword123!"
    new_pwd = "NewPassword456!"
    create_user_with_role(client, db, "Civil Engineer", email, old_pwd)

    # Request reset
    forgot_res = client.post("/auth/forgot-password", json={"email": email})
    assert forgot_res.status_code == 200
    reset_token = forgot_res.json().get("reset_token")
    assert reset_token is not None

    # Reset with new password
    reset_res = client.post("/auth/reset-password", json={"token": reset_token, "new_password": new_pwd})
    assert reset_res.status_code == 200

    # Old password fails
    old_login = client.post("/auth/login", data={"username": email, "password": old_pwd})
    assert old_login.status_code == 401

    # New password succeeds
    new_login = client.post("/auth/login", data={"username": email, "password": new_pwd})
    assert new_login.status_code == 200


# ── 5. Google OAuth2 Endpoint ─────────────────────────────────────────────────

def test_google_oauth2_endpoints(client: TestClient, db):
    # Status / URL check
    info_res = client.get("/auth/oauth/google")
    assert info_res.status_code == 200
    assert "configured" in info_res.json()

    # Login / Provisioning with mock token
    oauth_res = client.post("/auth/oauth/google", json={"id_token": "mock_civil_lead"})
    assert oauth_res.status_code == 200
    data = oauth_res.json()
    assert "access_token" in data
    assert "refresh_token" in data
    assert data["user"]["email"] == "civil_lead@gmail.com"


# ── 6. Administrator Audit Log Viewer ─────────────────────────────────────────

def test_admin_audit_logs_viewer(client: TestClient, db):
    admin_email = "admin_audit_user@test.com"
    eng_email = "eng_audit_user@test.com"
    create_user_with_role(client, db, "Administrator", admin_email, "AdminPass123!")
    create_user_with_role(client, db, "Civil Engineer", eng_email, "EngPass123!")

    admin_login = client.post("/auth/login", data={"username": admin_email, "password": "AdminPass123!"})
    admin_token = admin_login.json()["access_token"]

    eng_login = client.post("/auth/login", data={"username": eng_email, "password": "EngPass123!"})
    eng_token = eng_login.json()["access_token"]

    # Non-admin forbidden
    non_admin_res = client.get("/auth/audit-logs", headers={"Authorization": f"Bearer {eng_token}"})
    assert non_admin_res.status_code == 403

    # Admin access allowed with filtering
    admin_res = client.get("/auth/audit-logs?action=login&page=1&page_size=10", headers={"Authorization": f"Bearer {admin_token}"})
    assert admin_res.status_code == 200
    data = admin_res.json()
    assert "audit_logs" in data
    assert "total" in data
    assert data["total"] >= 1
    assert any(log["action"] == "login" for log in data["audit_logs"])
