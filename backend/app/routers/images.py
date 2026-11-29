import hashlib
import io
import json
import math
import os
import shutil
import uuid
from datetime import datetime
from pathlib import Path
from typing import List, Optional
from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from pydantic import BaseModel, Field
import cv2
from PIL import Image as PILImage
from sqlalchemy.orm import Session

from app.database import get_db
from app.config import settings
from app.models.inspection import Inspection
from app.models.inspection_image import InspectionImage, QualityStatus
from app.models.notification import Notification, AlertLevel
from app.models.user import User
from app.schemas.image import (
    ImageOut,
    ChunkInitRequest,
    ChunkInitResponse,
    ChunkStatusResponse,
    ChunkCompleteRequest,
)
from app.core.deps import get_current_user
from app.services.storage import storage
from app.services.preprocessing import (
    assess_quality,
    enhance_image,
    sharpen_image,
    shadow_reduction,
    edge_enhancement,
    texture_enhancement,
    roi_extraction,
)
from app.services.image_metadata import extract_exif_metadata_and_normalize
from app.services.image_tiling import process_high_res_tiled_image
from app.services.inference import (
    classify_damage,
    generate_gradcam,
    generate_gradcam_plus_plus,
    generate_saliency_map,
)
from app.services.segmentation import (
    segment_crack,
    extract_crack_geometry_and_boxes,
    draw_bounding_boxes,
    render_mask_png,
    render_skeleton_overlay,
)
from app.services.damage_classifier import detect_multi_class_damage, compute_overall_risk_score
from app.services.severity_engine import evaluate_structural_severity
from app.services.audit import log_action

router = APIRouter(tags=["Images"])

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png"}

CHUNK_UPLOAD_DIR = Path(settings.UPLOAD_DIR) / "chunk_sessions"
CHUNK_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)


class PointCalibrationRequest(BaseModel):
    x1: float = Field(..., description="X pixel coordinate of reference point 1")
    y1: float = Field(..., description="Y pixel coordinate of reference point 1")
    x2: float = Field(..., description="X pixel coordinate of reference point 2")
    y2: float = Field(..., description="Y pixel coordinate of reference point 2")
    known_distance_mm: float = Field(..., gt=0.0, description="Known physical distance between points in mm")
    reference_type: str = Field("ruler", description="Reference marker type: marker, ruler, sensor, manual")


def process_single_image_content(
    content: bytes,
    original_filename: str,
    inspection: Inspection,
    db: Session
) -> InspectionImage:
    """
    Unified image processing pipeline:
    1. EXIF orientation correction & GPS metadata extraction.
    2. Quality verification (blur, brightness, overexposure, completeness).
    3. High-resolution grid tiling (for large drone/survey images >= 1024px) to preserve hairline cracks.
    4. AI crack classification, segmentation, morphology & geometry.
    5. Multi-class damage detection, structural severity evaluation, and auto-tagging GPS coordinates.
    """
    ext = os.path.splitext(original_filename or "")[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        ext = ".jpg"

    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB}MB."
        )

    # 1. EXIF normalization and GPS extraction
    content, exif_meta = extract_exif_metadata_and_normalize(content)
    file_size_kb = round(len(content) / 1024.0, 2)

    # 2. MD5 calculation & Duplicate check
    md5 = hashlib.md5(content).hexdigest()
    duplicate = db.query(InspectionImage).filter(
        InspectionImage.inspection_id == inspection.id,
        InspectionImage.md5_hash == md5
    ).first()
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Duplicate image detected: '{original_filename}' was already uploaded to this inspection."
        )

    # 3. Readability & resolution check
    try:
        with PILImage.open(io.BytesIO(content)) as pil_img:
            width, height = pil_img.size
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Corrupt or unreadable image: '{original_filename}'"
        )

    if width < settings.MIN_IMAGE_WIDTH or height < settings.MIN_IMAGE_HEIGHT:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Image resolution {width}x{height} too small. Minimum required: {settings.MIN_IMAGE_WIDTH}x{settings.MIN_IMAGE_HEIGHT}."
        )

    # 4. Quality assessment (blur, brightness, overexposure, completeness)
    if not exif_meta.get("is_complete", True):
        blur_score, brightness, q_status = 0.0, 0.0, QualityStatus.INCOMPLETE
    else:
        try:
            blur_score, brightness, quality_status_str = assess_quality(
                content,
                blur_threshold=settings.BLUR_THRESHOLD,
                brightness_threshold=settings.BRIGHTNESS_THRESHOLD
            )
            q_status = QualityStatus(quality_status_str)
        except Exception:
            blur_score, brightness, q_status = None, None, QualityStatus.OK

    # 5. Save with secure randomized filename
    safe_filename = f"{uuid.uuid4().hex}{ext}"
    storage.save_file(safe_filename, io.BytesIO(content))

    # 6. High-Resolution Tiling & AI Assessment
    tiling_res = process_high_res_tiled_image(content, tile_size=512, overlap=64, min_dimension=1024)
    is_tiled = tiling_res["is_tiled"]
    has_crack = tiling_res["has_crack"]
    conf_score = tiling_res.get("confidence_score")
    mask = tiling_res["mask"]

    geom = extract_crack_geometry_and_boxes(mask, (height, width), calibration_mm_per_px=None)
    if is_tiled and tiling_res.get("bounding_boxes"):
        boxes_json = json.dumps(tiling_res["bounding_boxes"])
    else:
        boxes_json = geom.get("bounding_boxes")

    # Multi-class structural damage & overall risk score
    multi_damage = detect_multi_class_damage(
        content,
        has_crack=has_crack,
        crack_confidence=conf_score or 0.0
    )

    asset = inspection.asset
    asset_age = (datetime.utcnow().year - asset.construction_year) if (asset and asset.construction_year) else 20
    mat_type = asset.material_type if (asset and asset.material_type) else "Concrete"
    struct_type = asset.type.value if (asset and hasattr(asset.type, 'value')) else "Bridge"
    insp_freq = asset.inspection_frequency_days if (asset and asset.inspection_frequency_days) else 180

    sev_res = evaluate_structural_severity(
        has_damage=has_crack or bool(multi_damage),
        damage_types=multi_damage,
        crack_max_width_mm=geom.get("max_crack_width_mm"),
        crack_length_mm=geom.get("crack_length_mm"),
        crack_density_pct=geom.get("crack_density_pct"),
        damage_area_mm2=geom.get("crack_area_mm2"),
        crack_max_width_px=geom.get("max_crack_width_px"),
        crack_length_px=geom.get("crack_length_px"),
        damage_area_px=geom.get("crack_area_px"),
        is_calibrated=False,
        material_type=mat_type,
        structure_type=struct_type,
        asset_age_years=asset_age,
        inspection_frequency_days=insp_freq
    )

    risk_info = compute_overall_risk_score(
        multi_damage,
        asset_age_years=asset_age,
        inspection_freq_days=insp_freq,
        material_type=mat_type
    )

    # Auto-populate asset GPS coordinates if asset does not yet have coordinates
    gps_lat = exif_meta.get("gps_latitude")
    gps_lon = exif_meta.get("gps_longitude")
    gps_alt = exif_meta.get("gps_altitude")
    if asset and (asset.latitude is None or asset.longitude is None) and gps_lat and gps_lon:
        asset.latitude = gps_lat
        asset.longitude = gps_lon

    image_record = InspectionImage(
        inspection_id=inspection.id,
        file_path=safe_filename,
        original_filename=original_filename or safe_filename,
        md5_hash=md5,
        width=width,
        height=height,
        file_size_kb=file_size_kb,
        blur_score=blur_score,
        brightness=brightness,
        quality_status=q_status,
        has_crack=has_crack,
        confidence_score=conf_score,
        severity_level=sev_res["severity_level"],
        severity_explanation=sev_res["explanation"],
        crack_type=geom.get("crack_type"),
        crack_length_px=geom.get("crack_length_px"),
        max_crack_width_px=geom.get("max_crack_width_px"),
        avg_crack_width_px=geom.get("avg_crack_width_px"),
        crack_density_pct=geom.get("crack_density_pct"),
        crack_area_px=geom.get("crack_area_px"),
        crack_length_mm=geom.get("crack_length_mm"),
        max_crack_width_mm=geom.get("max_crack_width_mm"),
        avg_crack_width_mm=geom.get("avg_crack_width_mm"),
        crack_area_mm2=geom.get("crack_area_mm2"),
        orientation_deg=geom.get("orientation_deg"),
        branching_points=geom.get("branching_points"),
        is_calibrated=False,
        calibration_method="uncalibrated",
        calibration_mm_per_px=None,
        calibration_uncertainty_pct=None,
        bounding_boxes=boxes_json,
        damage_types=json.dumps(multi_damage),
        risk_score=float(risk_info["risk_score"]),
        gps_latitude=gps_lat,
        gps_longitude=gps_lon,
        gps_altitude=gps_alt,
        is_tiled=is_tiled,
    )
    db.add(image_record)
    return image_record


@router.post("/inspections/{inspection_id}/images", response_model=List[ImageOut], status_code=status.HTTP_201_CREATED)
async def upload_inspection_images(
    inspection_id: int,
    files: List[UploadFile] = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Upload multiple images for an inspection.
    Validates file extension, size, resolution, duplicate MD5, runs quality checks,
    corrects EXIF orientation, extracts GPS info, and applies high-res tiling if >= 1024px.
    """
    inspection = db.query(Inspection).filter(Inspection.id == inspection_id).first()
    if not inspection:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Inspection not found"
        )

    # Permission: Admin, Manager, or assigned Inspector
    role_name = current_user.role.name if current_user.role else ""
    if role_name not in ["Administrator", "Infrastructure Manager"]:
        if role_name == "Infrastructure Inspector" and inspection.inspector_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only upload images for your assigned inspections."
            )
        elif role_name not in ["Infrastructure Inspector"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your role cannot upload images."
            )

    uploaded_records: List[InspectionImage] = []

    for file in files:
        ext = os.path.splitext(file.filename or "")[1].lower()
        if ext not in ALLOWED_EXTENSIONS:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid file type '{ext}'. Allowed: .jpg, .jpeg, .png"
            )

        content = await file.read()
        image_record = process_single_image_content(
            content=content,
            original_filename=file.filename or "upload.jpg",
            inspection=inspection,
            db=db
        )
        uploaded_records.append(image_record)

    db.commit()
    for rec in uploaded_records:
        db.refresh(rec)

    log_action(
        db,
        action="upload_images",
        entity="inspection",
        entity_id=str(inspection_id),
        user_id=current_user.id
    )

    # Return with public file URL
    results = []
    for rec in uploaded_records:
        data = ImageOut.model_validate(rec)
        data.url = f"/uploads/{rec.file_path}"
        results.append(data)
    return results


# ── Chunked Upload Endpoints for Large Drone Imagery ─────────────────────────

@router.post("/images/chunk/init", response_model=ChunkInitResponse)
def init_chunked_upload(
    payload: ChunkInitRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Initializes a resumable chunked upload session for large drone / high-res inspection images."""
    inspection = db.query(Inspection).filter(Inspection.id == payload.inspection_id).first()
    if not inspection:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inspection not found")

    role_name = current_user.role.name if current_user.role else ""
    if role_name not in ["Administrator", "Infrastructure Manager", "Infrastructure Inspector"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to upload inspection imagery")

    upload_id = str(uuid.uuid4())
    session_dir = CHUNK_UPLOAD_DIR / upload_id
    session_dir.mkdir(parents=True, exist_ok=True)

    meta = {
        "upload_id": upload_id,
        "inspection_id": payload.inspection_id,
        "filename": payload.filename,
        "total_chunks": payload.total_chunks,
        "total_size_bytes": payload.total_size_bytes,
        "md5_hash": payload.md5_hash,
        "user_id": current_user.id
    }
    with open(session_dir / "meta.json", "w") as f:
        json.dump(meta, f)

    return ChunkInitResponse(
        upload_id=upload_id,
        inspection_id=payload.inspection_id,
        filename=payload.filename,
        total_chunks=payload.total_chunks,
        total_size_bytes=payload.total_size_bytes,
        message="Chunk session initialized successfully."
    )


@router.post("/images/chunk/upload")
async def upload_image_chunk(
    upload_id: str = Query(...),
    chunk_index: int = Query(...),
    chunk_file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Uploads a single slice of a chunked file transfer."""
    session_dir = CHUNK_UPLOAD_DIR / upload_id
    meta_path = session_dir / "meta.json"
    if not meta_path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Upload session not found or expired")

    with open(meta_path, "r") as f:
        meta = json.load(f)

    if chunk_index < 0 or chunk_index >= meta["total_chunks"]:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Invalid chunk_index {chunk_index}")

    chunk_data = await chunk_file.read()
    chunk_part_path = session_dir / f"chunk_{chunk_index:05d}.part"
    with open(chunk_part_path, "wb") as f:
        f.write(chunk_data)

    return {
        "upload_id": upload_id,
        "chunk_index": chunk_index,
        "bytes_received": len(chunk_data),
        "status": "received"
    }


@router.get("/images/chunk/{upload_id}/status", response_model=ChunkStatusResponse)
def get_chunk_upload_status(
    upload_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Queries upload progress and received chunks for resumable recovery."""
    session_dir = CHUNK_UPLOAD_DIR / upload_id
    meta_path = session_dir / "meta.json"
    if not meta_path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Upload session not found")

    with open(meta_path, "r") as f:
        meta = json.load(f)

    received = []
    for i in range(meta["total_chunks"]):
        if (session_dir / f"chunk_{i:05d}.part").exists():
            received.append(i)

    return ChunkStatusResponse(
        upload_id=upload_id,
        inspection_id=meta["inspection_id"],
        filename=meta["filename"],
        total_chunks=meta["total_chunks"],
        received_chunks=received,
        is_ready_to_complete=(len(received) == meta["total_chunks"])
    )


@router.post("/images/chunk/complete", response_model=ImageOut)
def complete_chunk_upload(
    payload: ChunkCompleteRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Reassembles uploaded chunks into the full image, performs verification,
    and runs the unified AI defect assessment and severity pipeline.
    """
    session_dir = CHUNK_UPLOAD_DIR / payload.upload_id
    meta_path = session_dir / "meta.json"
    if not meta_path.exists():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Upload session not found")

    with open(meta_path, "r") as f:
        meta = json.load(f)

    total = meta["total_chunks"]
    missing = []
    for i in range(total):
        if not (session_dir / f"chunk_{i:05d}.part").exists():
            missing.append(i)

    if missing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot complete upload: missing chunks {missing[:10]}"
        )

    full_buffer = io.BytesIO()
    for i in range(total):
        with open(session_dir / f"chunk_{i:05d}.part", "rb") as f:
            full_buffer.write(f.read())

    full_bytes = full_buffer.getvalue()

    if meta.get("md5_hash"):
        calc_md5 = hashlib.md5(full_bytes).hexdigest()
        if calc_md5.lower() != meta["md5_hash"].lower():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="MD5 checksum mismatch after chunk reassembly"
            )

    inspection = db.query(Inspection).filter(Inspection.id == meta["inspection_id"]).first()
    if not inspection:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inspection not found")

    image_record = process_single_image_content(
        content=full_bytes,
        original_filename=meta["filename"],
        inspection=inspection,
        db=db
    )
    db.commit()
    db.refresh(image_record)

    shutil.rmtree(session_dir, ignore_errors=True)

    log_action(
        db,
        action="chunked_upload_complete",
        entity="inspection_image",
        entity_id=str(image_record.id),
        user_id=current_user.id
    )

    out = ImageOut.model_validate(image_record)
    out.url = f"/uploads/{image_record.file_path}"
    return out


@router.get("/inspections/{inspection_id}/images", response_model=List[ImageOut])
def list_inspection_images(
    inspection_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List all images associated with an inspection."""
    images = db.query(InspectionImage).filter(InspectionImage.inspection_id == inspection_id).all()
    results = []
    for img in images:
        data = ImageOut.model_validate(img)
        data.url = f"/uploads/{img.file_path}"
        results.append(data)
    return results


@router.get("/images/{image_id}/preview")
def preview_image(
    image_id: int,
    mode: str = Query("original", pattern="^(original|enhanced|sharpen|shadow_reduction|edge|texture|roi|gradcam|gradcam_plus|saliency|mask|skeleton|boxes)$"),
    db: Session = Depends(get_db)
):
    """
    Stream either:
    - original: Raw uploaded image
    - enhanced: CLAHE + Gaussian denoising
    - sharpen: Unsharp masking for fissure sharpening
    - shadow_reduction: Illumination normalization & shadow attenuation
    - edge: Canny & Sobel crack boundary edge contours
    - texture: Concrete aggregate roughness & spalling texture
    - roi: Central concrete surface region-of-interest isolation
    - gradcam: Activation heatmap (explainable AI)
    - gradcam_plus: Grad-CAM++ with higher-order gradient weighting
    - saliency: Pixel-level gradient saliency map
    - mask: Segmentation mask overlay
    - skeleton: Medial axis crack skeleton & junction nodes
    - boxes: Multi-defect localized bounding boxes
    """
    image_record = db.query(InspectionImage).filter(InspectionImage.id == image_id).first()
    if not image_record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Image record not found"
        )

    file_path = storage.get_file_path(image_record.file_path)
    if not os.path.exists(file_path):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Image file missing from storage"
        )

    with open(file_path, "rb") as f:
        content = f.read()

    media_type = "image/jpeg" if file_path.lower().endswith((".jpg", ".jpeg")) else "image/png"

    try:
        if mode == "enhanced":
            return Response(content=enhance_image(content), media_type="image/jpeg")
        elif mode == "sharpen":
            return Response(content=sharpen_image(content), media_type="image/jpeg")
        elif mode == "shadow_reduction":
            return Response(content=shadow_reduction(content), media_type="image/jpeg")
        elif mode == "edge":
            return Response(content=edge_enhancement(content), media_type="image/jpeg")
        elif mode == "texture":
            return Response(content=texture_enhancement(content), media_type="image/jpeg")
        elif mode == "roi":
            return Response(content=roi_extraction(content), media_type="image/jpeg")
        elif mode == "gradcam":
            return Response(content=generate_gradcam(content), media_type="image/jpeg")
        elif mode == "gradcam_plus":
            return Response(content=generate_gradcam_plus_plus(content), media_type="image/jpeg")
        elif mode == "saliency":
            return Response(content=generate_saliency_map(content), media_type="image/jpeg")
        elif mode == "mask":
            _, overlay_rgb = segment_crack(content, has_crack=bool(image_record.has_crack))
            is_success, buffer = cv2.imencode(".jpg", cv2.cvtColor(overlay_rgb, cv2.COLOR_RGB2BGR))
            return Response(content=buffer.tobytes(), media_type="image/jpeg")
        elif mode == "skeleton":
            mask, _ = segment_crack(content, has_crack=bool(image_record.has_crack))
            return Response(content=render_skeleton_overlay(content, mask), media_type="image/jpeg")
        elif mode == "boxes":
            boxes_bytes = draw_bounding_boxes(content, image_record.bounding_boxes or "[]", image_record.damage_types)
            return Response(content=boxes_bytes, media_type="image/jpeg")
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to render mode '{mode}': {str(e)}"
        )

    return Response(content=content, media_type=media_type)


@router.put("/images/{image_id}/calibration", response_model=ImageOut)
def update_image_calibration(
    image_id: int,
    calibration_mm_per_px: float = Query(..., gt=0.0, le=10.0, description="Real-world mm per pixel scale factor"),
    calibration_method: str = Query("manual", description="Method: marker, ruler, sensor, manual, uncalibrated"),
    calibration_uncertainty_pct: Optional[float] = Query(None, ge=0.0, le=100.0, description="Estimated measurement uncertainty %"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Updates the pixel-to-real-world scale conversion ratio (mm/px) and recalculates
    physical dimensions (length, width, area in millimeters).
    """
    img = db.query(InspectionImage).filter(InspectionImage.id == image_id).first()
    if not img:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Image record not found")

    img.is_calibrated = True
    img.calibration_method = calibration_method
    img.calibration_mm_per_px = calibration_mm_per_px
    img.calibration_uncertainty_pct = calibration_uncertainty_pct or 5.0

    if img.crack_length_px:
        img.crack_length_mm = round(img.crack_length_px * calibration_mm_per_px, 2)
    if img.max_crack_width_px:
        img.max_crack_width_mm = round(img.max_crack_width_px * calibration_mm_per_px, 2)
    if img.avg_crack_width_px:
        img.avg_crack_width_mm = round(img.avg_crack_width_px * calibration_mm_per_px, 2)
    if img.crack_area_px:
        img.crack_area_mm2 = round(img.crack_area_px * (calibration_mm_per_px ** 2), 2)

    db.commit()
    db.refresh(img)
    data = ImageOut.model_validate(img)
    data.url = f"/uploads/{img.file_path}"
    return data


@router.post("/images/{image_id}/calibrate-points", response_model=ImageOut)
def calibrate_image_with_two_points(
    image_id: int,
    req: PointCalibrationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Interactive two-point calibration: computes pixel distance between two reference clicks
    and known physical millimeter distance, propagating measurement uncertainty.
    """
    img = db.query(InspectionImage).filter(InspectionImage.id == image_id).first()
    if not img:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Image record not found")

    d_px = math.sqrt((req.x2 - req.x1) ** 2 + (req.y2 - req.y1) ** 2)
    if d_px < 5.0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reference points are too close together (< 5px) to achieve reliable calibration."
        )

    mm_per_px = round(req.known_distance_mm / d_px, 4)
    # Manual marker click placement carries estimated ±1.5px variance per endpoint
    click_variance_px = 1.5
    uncertainty_pct = round(min(50.0, (click_variance_px * math.sqrt(2) / d_px) * 100.0), 2)

    img.is_calibrated = True
    img.calibration_method = req.reference_type
    img.calibration_mm_per_px = mm_per_px
    img.calibration_uncertainty_pct = uncertainty_pct

    if img.crack_length_px:
        img.crack_length_mm = round(img.crack_length_px * mm_per_px, 2)
    if img.max_crack_width_px:
        img.max_crack_width_mm = round(img.max_crack_width_px * mm_per_px, 2)
    if img.avg_crack_width_px:
        img.avg_crack_width_mm = round(img.avg_crack_width_px * mm_per_px, 2)
    if img.crack_area_px:
        img.crack_area_mm2 = round(img.crack_area_px * (mm_per_px ** 2), 2)

    db.commit()
    db.refresh(img)
    data = ImageOut.model_validate(img)
    data.url = f"/uploads/{img.file_path}"
    return data


@router.post("/inspections/{inspection_id}/analyze")
def analyze_inspection_images(
    inspection_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Runs AI crack and damage assessment on all uploaded images in an inspection.
    Updates detection confidence and damage severity in the database.
    """
    inspection = db.query(Inspection).filter(Inspection.id == inspection_id).first()
    if not inspection:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Inspection not found"
        )

    images = db.query(InspectionImage).filter(InspectionImage.inspection_id == inspection_id).all()
    if not images:
        return {
            "inspection_id": inspection_id,
            "total_images": 0,
            "cracked_count": 0,
            "max_severity": "None",
            "images": []
        }

    cracked_count = 0
    severity_order = {"Critical": 4, "High": 3, "Medium": 2, "Low": 1, "None": 0}
    max_severity = "None"

    for img in images:
        file_path = storage.get_file_path(img.file_path)
        if os.path.exists(file_path):
            with open(file_path, "rb") as f:
                content = f.read()
            eval_res = classify_damage(content)
            has_crack = eval_res.get("has_crack", False)
            img.has_crack = has_crack
            img.confidence_score = eval_res.get("confidence_score")
            img.severity_level = eval_res.get("severity_level")

            # Extract segmentation mask, bounding boxes & morphology measurements
            mask, _ = segment_crack(content, has_crack=has_crack)
            geom = extract_crack_geometry_and_boxes(
                mask,
                (img.height, img.width),
                calibration_mm_per_px=img.calibration_mm_per_px
            )
            img.crack_type = geom.get("crack_type")
            img.crack_length_px = geom.get("crack_length_px")
            img.max_crack_width_px = geom.get("max_crack_width_px")
            img.avg_crack_width_px = geom.get("avg_crack_width_px")
            img.crack_density_pct = geom.get("crack_density_pct")
            img.crack_area_px = geom.get("crack_area_px")
            img.crack_length_mm = geom.get("crack_length_mm")
            img.max_crack_width_mm = geom.get("max_crack_width_mm")
            img.avg_crack_width_mm = geom.get("avg_crack_width_mm")
            img.crack_area_mm2 = geom.get("crack_area_mm2")
            img.orientation_deg = geom.get("orientation_deg")
            img.branching_points = geom.get("branching_points")
            img.bounding_boxes = geom.get("bounding_boxes")

            # Multi-class structural damage & overall risk score
            multi_damage = detect_multi_class_damage(
                content,
                has_crack=has_crack,
                crack_confidence=eval_res.get("confidence_score") or 0.0,
                crack_boxes=geom.get("boxes_list", [])
            )

            asset = inspection.asset
            asset_age = (datetime.utcnow().year - asset.construction_year) if (asset and asset.construction_year) else 20
            mat_type = asset.material_type if (asset and asset.material_type) else "Concrete"
            struct_type = asset.type.value if (asset and hasattr(asset.type, 'value')) else "Bridge"
            insp_freq = asset.inspection_frequency_days if (asset and asset.inspection_frequency_days) else 180

            sev_res = evaluate_structural_severity(
                has_damage=has_crack or bool(multi_damage),
                damage_types=multi_damage,
                crack_max_width_mm=img.max_crack_width_mm,
                crack_length_mm=img.crack_length_mm,
                crack_density_pct=img.crack_density_pct,
                damage_area_mm2=img.crack_area_mm2,
                crack_max_width_px=img.max_crack_width_px,
                crack_length_px=img.crack_length_px,
                damage_area_px=img.crack_area_px,
                is_calibrated=img.is_calibrated,
                material_type=mat_type,
                structure_type=struct_type,
                asset_age_years=asset_age,
                inspection_frequency_days=insp_freq
            )
            img.severity_level = sev_res["severity_level"]
            img.severity_explanation = sev_res["explanation"]

            risk_info = compute_overall_risk_score(
                multi_damage,
                asset_age_years=asset_age,
                inspection_freq_days=insp_freq,
                material_type=mat_type
            )
            img.damage_types = json.dumps(multi_damage)
            img.risk_score = float(risk_info["risk_score"])

            if img.has_crack:
                cracked_count += 1

            sev_rank = {"Critical / Requires Urgent Engineering Review": 4, "Critical": 4, "Severe": 3, "High": 3, "Moderate": 2, "Medium": 2, "Minor": 1, "Low": 1, "No Visible Damage": 0, "None": 0}
            if sev_rank.get(img.severity_level, 0) > sev_rank.get(max_severity, 0):
                max_severity = img.severity_level

    if max_severity in ["Critical / Requires Urgent Engineering Review", "Critical", "Severe", "High"]:
        asset_name = inspection.asset.name if inspection.asset else f"Asset #{inspection.asset_id}"
        db.add(Notification(
            target_role="Civil Engineer",
            title=f"High Risk Alert: {asset_name}",
            message=f"Inspection #{inspection_id} detected {max_severity} on {asset_name}. Qualified engineering review required.",
            alert_level=AlertLevel.CRITICAL if "Critical" in max_severity else AlertLevel.HIGH,
            link=f"/inspections/{inspection_id}"
        ))

    db.commit()

    results = []
    for img in images:
        data = ImageOut.model_validate(img)
        data.url = f"/uploads/{img.file_path}"
        results.append(data)

    return {
        "inspection_id": inspection_id,
        "total_images": len(images),
        "cracked_count": cracked_count,
        "uncracked_count": len(images) - cracked_count,
        "max_severity": max_severity,
        "images": results
    }

