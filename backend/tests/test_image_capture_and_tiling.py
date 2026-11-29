"""
backend/tests/test_image_capture_and_tiling.py – Unit & Integration Tests for Milestone 4 B2:
- EXIF orientation correction and normalization
- EXIF GPS coordinate extraction and decimal conversion
- Image completeness checks and quality status (overexposed, low_light, incomplete, ok)
- High-resolution grid tiling, mask merging, and bounding box NMS
- Drone inspection chunked upload workflow (init -> upload slices -> status -> complete)
- Asset GPS auto-population from EXIF coordinates
"""

import io
import json
import hashlib
from datetime import date
import cv2
import numpy as np
import pytest
from PIL import Image, ExifTags
from PIL.TiffImagePlugin import IFDRational
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
import app.models
from app.main import app
from app.models.role import Role
from app.models.user import User
from app.models.infrastructure_asset import InfrastructureAsset, AssetType
from app.models.inspection import Inspection, InspectionStatus
from app.models.inspection_image import InspectionImage, QualityStatus
from app.services.seed import seed_roles
from app.services.image_metadata import extract_exif_metadata_and_normalize, _convert_gps_to_degrees
from app.services.image_tiling import (
    calculate_iou,
    nms_bounding_boxes,
    generate_tiles,
    process_high_res_tiled_image,
)
from app.services.preprocessing import assess_quality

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


def create_auth_headers(client: TestClient, db, role_name: str = "Administrator"):
    role = db.query(Role).filter(Role.name == role_name).first()
    email = f"{role_name.lower().replace(' ', '_')}@test.com"
    pwd = "SecurePassword123!"

    user = db.query(User).filter(User.email == email).first()
    if not user:
        client.post("/auth/register", json={
            "email": email,
            "full_name": f"Test {role_name}",
            "password": pwd,
            "role_id": role.id
        })

    res = client.post("/auth/login", data={"username": email, "password": pwd})
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def create_sample_jpeg(width=300, height=300, color=(128, 128, 128), add_noise=True):
    img = Image.new("RGB", (width, height), color)
    if add_noise:
        np_img = np.array(img)
        noise = np.random.randint(0, 40, (height, width, 3), dtype=np.uint8)
        np_img = np.clip(np_img + noise, 0, 255).astype(np.uint8)
        img = Image.fromarray(np_img)
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


# ── 1. Unit Test: EXIF Orientation Normalization ──────────────────────────────
def test_exif_orientation_correction():
    # Create image with EXIF orientation 6 (90 deg CW rotation)
    img = Image.new("RGB", (100, 200), (200, 100, 50))
    # Draw simple gradient/feature
    np_img = np.array(img)
    np_img[:50, :50] = [10, 20, 30]
    img = Image.fromarray(np_img)

    exif = img.getexif()
    exif[0x0112] = 6  # Orientation tag: 6 = Rotate 90 CW

    buf = io.BytesIO()
    img.save(buf, format="JPEG", exif=exif)
    raw_bytes = buf.getvalue()

    normalized_bytes, meta = extract_exif_metadata_and_normalize(raw_bytes)
    assert meta["orientation_corrected"] is True
    assert meta["is_complete"] is True

    # After 90 deg CW transpose of (100, 200), dimensions should be transposed to (200, 100)
    trans_img = Image.open(io.BytesIO(normalized_bytes))
    assert trans_img.size == (200, 100)


# ── 2. Unit Test: EXIF GPS Extraction ─────────────────────────────────────────
def test_exif_gps_extraction():
    # Degrees converter helper
    deg = _convert_gps_to_degrees((37.0, 46.0, 29.8))
    assert deg is not None
    assert round(deg, 4) == round(37 + 46/60 + 29.8/3600, 4)

    # Build image with GPS IFD
    img = Image.new("RGB", (150, 150), (120, 130, 140))
    # add slight texture so it's complete
    np_img = np.array(img)
    np_img[10:30, 10:30] = 50
    img = Image.fromarray(np_img)

    exif = img.getexif()
    gps_ifd = exif.get_ifd(ExifTags.IFD.GPSInfo)
    gps_ifd[1] = "N"
    gps_ifd[2] = (37.0, 46.0, 29.8)
    gps_ifd[3] = "W"
    gps_ifd[4] = (122.0, 25.0, 9.8)
    gps_ifd[5] = 0
    gps_ifd[6] = IFDRational(455, 10)
    exif[0x8825] = gps_ifd

    buf = io.BytesIO()
    img.save(buf, format="JPEG", exif=exif.tobytes())
    raw_bytes = buf.getvalue()

    _, meta = extract_exif_metadata_and_normalize(raw_bytes)
    assert meta["gps_latitude"] is not None
    assert round(meta["gps_latitude"], 2) == 37.77
    assert meta["gps_longitude"] is not None
    assert round(meta["gps_longitude"], 2) == -122.42
    assert meta["gps_altitude"] == 45.5


# ── 3. Unit Test: Quality Verification (Overexposed & Incomplete) ─────────────
def test_quality_status_levels():
    # Normal image
    normal_bytes = create_sample_jpeg(300, 300, color=(120, 120, 120), add_noise=True)
    b_score, brightness, q_status = assess_quality(normal_bytes)
    assert q_status in ["ok", "blurry"]

    # Overexposed image (mean brightness > 230)
    overexp_bytes = create_sample_jpeg(300, 300, color=(245, 245, 245), add_noise=False)
    _, over_bright, over_status = assess_quality(overexp_bytes)
    assert over_bright > 230
    assert over_status == "overexposed"

    # Incomplete / truncated image check
    truncated_bytes = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00"
    _, meta = extract_exif_metadata_and_normalize(truncated_bytes)
    assert meta["is_complete"] is False


# ── 4. Unit Test: High-Res Grid Tiling & NMS ──────────────────────────────────
def test_high_resolution_tiling_and_nms():
    # Test calculate_iou and NMS
    boxA = {"x": 100, "y": 100, "width": 50, "height": 50, "confidence": 0.9, "type": "Crack"}
    boxB = {"x": 110, "y": 110, "width": 50, "height": 50, "confidence": 0.8, "type": "Crack"}
    iou = calculate_iou(boxA, boxB)
    assert iou > 0.4

    nms_kept = nms_bounding_boxes([boxA, boxB], iou_threshold=0.4)
    assert len(nms_kept) == 1
    assert nms_kept[0]["confidence"] == 0.9

    # Generate tiles for a 1200x1200px image
    img_bgr = np.ones((1200, 1200, 3), dtype=np.uint8) * 128
    # Draw synthetic crack line across center
    cv2.line(img_bgr, (200, 600), (1000, 600), (20, 20, 20), 4)

    tiles = generate_tiles(img_bgr, tile_size=512, overlap=64)
    assert len(tiles) >= 4  # 3x3 grid = 9 tiles

    # Test full tiled processing function
    success, enc = cv2.imencode(".jpg", img_bgr)
    assert success
    res = process_high_res_tiled_image(enc.tobytes(), tile_size=512, overlap=64, min_dimension=1000)
    assert res["is_tiled"] is True
    assert res["num_tiles"] == len(tiles)
    assert res["mask"].shape == (1200, 1200)


# ── 5. Integration Test: Drone Inspection Chunked Upload Workflow ─────────────
def test_drone_chunked_upload_workflow(client: TestClient, db):
    headers = create_auth_headers(client, db, "Administrator")

    # 1. Create Asset & Inspection
    asset = InfrastructureAsset(
        asset_code="BRG-TEST-01",
        name="High-Res Deck Viaduct",
        type=AssetType.BRIDGE,
        location_text="GPS Survey Zone",
        material_type="Concrete",
        construction_year=2015,
        inspection_frequency_days=90
    )
    db.add(asset)
    db.commit()
    db.refresh(asset)

    admin_user = db.query(User).filter(User.email == "administrator@test.com").first()
    inspection = Inspection(
        asset_id=asset.id,
        inspector_id=admin_user.id,
        inspection_date=date(2026, 11, 29),
        status=InspectionStatus.IN_PROGRESS
    )
    db.add(inspection)
    db.commit()
    db.refresh(inspection)

    # 2. Prepare sample high-res image bytes
    full_image_bytes = create_sample_jpeg(400, 400, color=(140, 140, 140), add_noise=True)
    full_md5 = hashlib.md5(full_image_bytes).hexdigest()
    total_len = len(full_image_bytes)

    # Split into 3 chunks
    chunk_size = total_len // 3
    chunks = [
        full_image_bytes[:chunk_size],
        full_image_bytes[chunk_size:chunk_size*2],
        full_image_bytes[chunk_size*2:]
    ]

    # 3. Init chunked upload
    init_res = client.post("/images/chunk/init", headers=headers, json={
        "inspection_id": inspection.id,
        "filename": "drone_orthomosaic_deck.jpg",
        "total_chunks": 3,
        "total_size_bytes": total_len,
        "md5_hash": full_md5
    })
    assert init_res.status_code == 200, init_res.text
    init_data = init_res.json()
    upload_id = init_data["upload_id"]
    assert upload_id is not None

    # 4. Upload each chunk
    for i, c_data in enumerate(chunks):
        up_res = client.post(
            f"/images/chunk/upload?upload_id={upload_id}&chunk_index={i}",
            headers=headers,
            files={"chunk_file": (f"part_{i}.bin", io.BytesIO(c_data), "application/octet-stream")}
        )
        assert up_res.status_code == 200, up_res.text
        assert up_res.json()["chunk_index"] == i

    # 5. Check status
    stat_res = client.get(f"/images/chunk/{upload_id}/status", headers=headers)
    assert stat_res.status_code == 200
    stat_data = stat_res.json()
    assert stat_data["received_chunks"] == [0, 1, 2]
    assert stat_data["is_ready_to_complete"] is True

    # 6. Complete chunked upload
    comp_res = client.post("/images/chunk/complete", headers=headers, json={
        "upload_id": upload_id
    })
    assert comp_res.status_code == 200, comp_res.text
    comp_data = comp_res.json()
    assert comp_data["original_filename"] == "drone_orthomosaic_deck.jpg"
    assert comp_data["inspection_id"] == inspection.id
    assert comp_data["md5_hash"] == full_md5
    assert comp_data["quality_status"] in ["ok", "blurry", "low_light"]


# ── 6. Integration Test: Asset GPS Auto-Population from EXIF ───────────────────
def test_asset_gps_auto_population(client: TestClient, db):
    headers = create_auth_headers(client, db, "Administrator")

    # Asset with empty GPS coordinates
    asset = InfrastructureAsset(
        asset_code="BRG-TEST-02",
        name="Unmapped Overpass",
        type=AssetType.BRIDGE,
        location_text="Unmapped Km 44",
        latitude=None,
        longitude=None
    )
    db.add(asset)
    db.commit()
    db.refresh(asset)

    admin_user = db.query(User).filter(User.email == "administrator@test.com").first()
    inspection = Inspection(
        asset_id=asset.id,
        inspector_id=admin_user.id,
        inspection_date=date(2026, 11, 29),
        status=InspectionStatus.IN_PROGRESS
    )
    db.add(inspection)
    db.commit()
    db.refresh(inspection)

    # Generate image with GPS EXIF (Lat: 40.7128 N, Lon: 74.0060 W)
    img = Image.new("RGB", (300, 300), (130, 130, 130))
    np_img = np.array(img)
    np_img[20:60, 20:60] = 70
    img = Image.fromarray(np_img)

    exif = img.getexif()
    gps_ifd = exif.get_ifd(ExifTags.IFD.GPSInfo)
    gps_ifd[1] = "N"
    gps_ifd[2] = (40.0, 42.0, 46.08)  # 40.7128 N
    gps_ifd[3] = "W"
    gps_ifd[4] = (74.0, 0.0, 21.6)    # 74.0060 W
    gps_ifd[5] = 0
    gps_ifd[6] = 22.0
    exif[0x8825] = gps_ifd

    buf = io.BytesIO()
    img.save(buf, format="JPEG", exif=exif.tobytes())
    gps_img_bytes = buf.getvalue()

    upload_res = client.post(
        f"/inspections/{inspection.id}/images",
        headers=headers,
        files={"files": ("gps_survey_point.jpg", io.BytesIO(gps_img_bytes), "image/jpeg")}
    )
    assert upload_res.status_code == 201, upload_res.text
    image_list = upload_res.json()
    assert len(image_list) == 1
    uploaded_image = image_list[0]
    assert uploaded_image["gps_latitude"] is not None
    assert round(uploaded_image["gps_latitude"], 2) == 40.71
    assert uploaded_image["gps_longitude"] is not None
    assert round(uploaded_image["gps_longitude"], 2) == -74.01

    # Verify that asset.latitude and asset.longitude were automatically populated!
    db.refresh(asset)
    assert asset.latitude is not None
    assert round(asset.latitude, 2) == 40.71
    assert asset.longitude is not None
    assert round(asset.longitude, 2) == -74.01
