"""
Shared pytest fixtures for InfraScan backend tests.
"""
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base, get_db
from app.main import app
from app.services.security import hash_password, create_access_token

TEST_DATABASE_URL = "sqlite:///:memory:"
engine = create_engine(TEST_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(scope="function")
def db_session():
    import app.models  # noqa: F401
    Base.metadata.create_all(bind=engine)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture(scope="function")
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def _create_user(db, full_name, email, password, role):
    from app.models.user import User
    user = User(full_name=full_name, email=email, password_hash=hash_password(password), role=role, is_active=True)
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@pytest.fixture
def admin_user(db_session):
    return _create_user(db_session, "Admin User", "admin@test.com", "Admin123!", "admin")

@pytest.fixture
def inspector_user(db_session):
    return _create_user(db_session, "Inspector User", "inspector@test.com", "Inspect123!", "inspector")

@pytest.fixture
def engineer_user(db_session):
    return _create_user(db_session, "Engineer User", "engineer@test.com", "Eng123!", "civil_engineer")

@pytest.fixture
def manager_user(db_session):
    return _create_user(db_session, "Manager User", "manager@test.com", "Mgr123!", "manager")

@pytest.fixture
def admin_token(admin_user):
    return create_access_token(data={"sub": admin_user.email})

@pytest.fixture
def inspector_token(inspector_user):
    return create_access_token(data={"sub": inspector_user.email})

@pytest.fixture
def engineer_token(engineer_user):
    return create_access_token(data={"sub": engineer_user.email})

@pytest.fixture
def manager_token(manager_user):
    return create_access_token(data={"sub": manager_user.email})

def auth_header(token):
    return {"Authorization": f"Bearer {token}"}

@pytest.fixture
def sample_asset(db_session, admin_user):
    from app.models.asset import InfrastructureAsset
    asset = InfrastructureAsset(name="Test Bridge", asset_type="bridge", material_type="concrete", address="123 Test Road",
        latitude=28.6139, longitude=77.2090, construction_year=2010, responsible_department="PWD",
        inspection_frequency_days=180, importance_level="high", created_by=admin_user.user_id)
    db_session.add(asset); db_session.commit(); db_session.refresh(asset)
    return asset

@pytest.fixture
def sample_inspection(db_session, sample_asset, inspector_user):
    from app.models.inspection import Inspection
    from datetime import date
    insp = Inspection(asset_id=sample_asset.asset_id, inspector_id=inspector_user.user_id, inspection_date=date(2026, 11, 20), status="assigned")
    db_session.add(insp); db_session.commit(); db_session.refresh(insp)
    return insp

@pytest.fixture
def sample_image(db_session, sample_inspection, inspector_user):
    from app.models.image import Image
    img = Image(inspection_id=sample_inspection.inspection_id, uploaded_by=inspector_user.user_id,
        file_path="storage/uploads/1/testimage.jpg", original_filename="photo1.jpg", file_hash="a"*64,
        width_px=1920, height_px=1080, file_size_bytes=500000, source="camera",
        blur_score=250.0, brightness_score=120.0, quality_status="passed")
    db_session.add(img); db_session.commit(); db_session.refresh(img)
    return img
