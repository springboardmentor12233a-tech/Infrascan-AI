"""
backend/tests/test_model_registry_and_severity.py – Unit & Integration Tests for:
1. Severity Engine (5 standardized tiers, calibration rules, traceable explanation)
2. Interactive Calibration Endpoint & Uncertainty Propagation
3. Dynamic Model Registry, Hot-Swap, Role Permissions, & Rollback
4. Geospatial Endpoint, Unmapped Assets, and GeoJSON Export
5. Multi-Temporal Crack Progression Analysis
"""

import pytest
import io
import json
from datetime import date
from PIL import Image
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
import app.models
from app.main import app
from app.models.role import Role, ROLE_NAMES
from app.models.user import User
from app.models.infrastructure_asset import InfrastructureAsset, AssetType
from app.models.inspection import Inspection, InspectionStatus
from app.models.inspection_image import InspectionImage, QualityStatus
from app.models.model_registry import ModelRegistry
from app.services.seed import seed_roles
from app.services.severity_engine import evaluate_structural_severity, SEVERITY_ORDER
from app.services.progression import register_and_diff_crack_images

# In-memory test DB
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


def get_token_for_role(client: TestClient, db, role_name: str, email: str = None) -> str:
    role = db.query(Role).filter(Role.name == role_name).first()
    role_id = role.id if role else 1
    user_email = email or f"{role_name.lower().replace(' ', '_')}@test.com"
    client.post("/auth/register", json={
        "email": user_email,
        "password": "Password123!",
        "full_name": f"Test {role_name}",
        "role_id": role_id
    })
    res = client.post("/auth/login", data={"username": user_email, "password": "Password123!"})
    return res.json()["access_token"]


# ── 1. Severity Engine Tests ──────────────────────────────────────────────────

def test_severity_no_visible_damage():
    res = evaluate_structural_severity(has_damage=False)
    assert res["severity_level"] == "No Visible Damage"
    assert "No crack or surface defects detected" in res["explanation"]


def test_severity_calibrated_concrete_critical():
    # Width 3.5mm exceeds critical threshold for concrete (3.0mm)
    res = evaluate_structural_severity(
        has_damage=True,
        crack_max_width_mm=3.5,
        crack_length_mm=400.0,
        is_calibrated=True,
        material_type="Concrete",
        structure_type="Bridge"
    )
    assert res["severity_level"] == "Critical / Requires Urgent Engineering Review"
    assert "critical threshold" in res["explanation"]


def test_severity_uncalibrated_pixel_fallback():
    # Width 30px on uncalibrated image falls in Severe (>22px)
    res = evaluate_structural_severity(
        has_damage=True,
        crack_max_width_px=30.0,
        crack_length_px=300.0,
        is_calibrated=False,
        material_type="Concrete"
    )
    assert res["severity_level"] == "Severe"
    assert "Uncalibrated pixel width" in res["explanation"]


def test_severity_urgent_rebar_floor():
    # Exposed Reinforcement triggers critical floor
    res = evaluate_structural_severity(
        has_damage=True,
        damage_types=[{"damage_type": "Exposed Reinforcement"}]
    )
    assert res["severity_level"] == "Critical / Requires Urgent Engineering Review"
    assert "Exposed Reinforcement" in res["explanation"]


# ── 2. Interactive Two-Point Calibration Endpoint Tests ───────────────────────

def test_two_point_calibration_endpoint(client: TestClient, db):
    admin_token = get_token_for_role(client, db, "Administrator", "admin_calib@test.com")
    headers = {"Authorization": f"Bearer {admin_token}"}

    # Create dummy asset, inspection, image
    asset = InfrastructureAsset(asset_code="CAL-01", name="Calib Pier", type=AssetType.BRIDGE)
    db.add(asset)
    db.commit()

    admin_user = db.query(User).filter(User.email == "admin_calib@test.com").first()
    insp = Inspection(asset_id=asset.id, inspector_id=admin_user.id, inspection_date=date(2026, 11, 1), status=InspectionStatus.COMPLETED)
    db.add(insp)
    db.commit()

    img = InspectionImage(
        inspection_id=insp.id,
        file_path="dummy.jpg",
        original_filename="dummy.jpg",
        md5_hash="12345678901234567890123456789012",
        width=1000,
        height=1000,
        file_size_kb=50.0,
        crack_length_px=200,
        max_crack_width_px=10.0,
        crack_area_px=2000,
        is_calibrated=False
    )
    db.add(img)
    db.commit()

    # Calibrate points: (100, 100) to (100, 300) = 200px represents 100.0 mm -> 0.5 mm/px
    payload = {
        "x1": 100.0,
        "y1": 100.0,
        "x2": 100.0,
        "y2": 300.0,
        "known_distance_mm": 100.0,
        "reference_type": "ruler"
    }
    res = client.post(f"/images/{img.id}/calibrate-points", json=payload, headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert data["is_calibrated"] is True
    assert data["calibration_method"] == "ruler"
    assert data["calibration_mm_per_px"] == 0.5
    assert data["crack_length_mm"] == 100.0  # 200px * 0.5 mm/px
    assert data["max_crack_width_mm"] == 5.0  # 10px * 0.5 mm/px
    assert data["calibration_uncertainty_pct"] is not None


# ── 3. Dynamic Model Registry & Hot-Swap Tests ────────────────────────────────

def test_model_comparison_and_role_permissions(client: TestClient, db):
    inspector_token = get_token_for_role(client, db, "Infrastructure Inspector", "inspector_mod@test.com")
    admin_token = get_token_for_role(client, db, "Administrator", "admin_mod@test.com")

    # 1. Any authenticated user can read model comparison
    res = client.get("/analytics/model-comparison", headers={"Authorization": f"Bearer {inspector_token}"})
    assert res.status_code == 200
    data = res.json()
    assert "models" in data
    assert len(data["models"]) >= 5

    # 2. Non-admin cannot deploy models (Forbidden)
    deploy_res = client.post(
        "/analytics/models/efficientnet_b0/deploy",
        headers={"Authorization": f"Bearer {inspector_token}"}
    )
    assert deploy_res.status_code == 403

    # 3. Admin can deploy models and rollback
    admin_deploy = client.post(
        "/analytics/models/efficientnet_b0/deploy",
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert admin_deploy.status_code == 200
    assert admin_deploy.json()["active_model"]["id"] == "efficientnet_b0"

    # Rollback
    rollback_res = client.post(
        "/analytics/models/rollback",
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert rollback_res.status_code == 200
    assert "rolled back" in rollback_res.json()["message"]


# ── 4. Geospatial & GeoJSON Export Tests ───────────────────────────────────────

def test_geospatial_and_geojson_export(client: TestClient, db):
    admin_token = get_token_for_role(client, db, "Administrator", "admin_geo@test.com")
    headers = {"Authorization": f"Bearer {admin_token}"}

    # Add asset with GPS
    asset = InfrastructureAsset(
        asset_code="GEO-01",
        name="GPS Bridge",
        type=AssetType.BRIDGE,
        latitude=37.7749,
        longitude=-122.4194
    )
    db.add(asset)
    db.commit()

    res = client.get("/analytics/geospatial", headers=headers)
    assert res.status_code == 200
    data = res.json()
    assert "geojson" in data
    assert data["geojson"]["type"] == "FeatureCollection"
    assert len(data["geojson"]["features"]) >= 1

    # GeoJSON file download
    export_res = client.get("/analytics/geospatial/export.geojson", headers=headers)
    assert export_res.status_code == 200
    assert export_res.headers["content-type"] == "application/geo+json"
