"""Security tests."""
from tests.conftest import auth_header

def test_no_token_401(client):
    r = client.get("/users/me")
    assert r.status_code == 401

def test_inspector_cannot_access_admin_route(client, inspector_token):
    r = client.get("/users", headers=auth_header(inspector_token))
    assert r.status_code == 403

def test_inactive_user_blocked(client, db_session, inspector_user, inspector_token):
    inspector_user.is_active = False
    db_session.commit()
    r = client.get("/users/me", headers=auth_header(inspector_token))
    assert r.status_code == 403

def test_bad_token_rejected(client):
    r = client.get("/users/me", headers={"Authorization": "Bearer invalidtoken123"})
    assert r.status_code == 401

def test_duplicate_registration(client):
    data = {"full_name": "Test", "email": "dupe@test.com", "password": "StrongPass1!"}
    r1 = client.post("/auth/register", json=data)
    assert r1.status_code == 201
    r2 = client.post("/auth/register", json=data)
    assert r2.status_code == 400
