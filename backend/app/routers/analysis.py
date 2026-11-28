"""
AI Analysis Router
Handles crack detection, segmentation, and results retrieval.
"""
import logging
from typing import Any, Dict, List, Optional
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, require_roles
from app.models.user import User
from app.models.ai_prediction import AIPrediction
from app.models.damage_measurement import DamageMeasurement
from app.models.severity_assessment import SeverityAssessment
from app.models.image import Image as ImageModel
from app.models.model_version import ModelVersion
from app.config import settings

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/analysis", tags=["AI Analysis"])


# ---------------------------------------------------------------------------
# Trigger analysis
# ---------------------------------------------------------------------------
@router.post("/images/{image_id}/analyze", status_code=202)
def trigger_analysis(
    image_id: int,
    conf_threshold: float = Query(default=0.25, ge=0.01, le=0.99, description="Confidence threshold (0.25 from M2 evaluation)"),
    calibration_px_per_mm: Optional[float] = Query(default=None, description="Calibration scale (pixels per mm). Omit for pixel-only measurements."),
    background_tasks: BackgroundTasks = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Trigger AI crack detection and analysis for a specific image.
    Runs asynchronously in the background.

    Required roles: inspector (own inspection), civil_engineer, admin
    """
    # Verify image exists and user has access
    image = db.query(ImageModel).filter(ImageModel.image_id == image_id).first()
    if not image:
        raise HTTPException(status_code=404, detail="Image not found")

    # Role-based access: inspectors can only analyze their own inspection images
    if current_user.role == "inspector":
        from app.models.inspection import Inspection
        insp = db.query(Inspection).filter(
            Inspection.inspection_id == image.inspection_id,
            Inspection.inspector_id == current_user.user_id,
        ).first()
        if not insp:
            raise HTTPException(status_code=403, detail="Access denied: not your inspection")

    # Create/reset prediction record as "pending"
    existing = db.query(AIPrediction).filter(AIPrediction.image_id == image_id).first()
    if existing and existing.status == "running":
        return {"message": "Analysis already in progress", "prediction_id": existing.prediction_id, "status": "running"}

    if not existing:
        from app.models.ai_prediction import AIPrediction as PredModel
        pred = PredModel(image_id=image_id, status="pending")
        db.add(pred)
        db.commit()
        db.refresh(pred)
        pred_id = pred.prediction_id
    else:
        existing.status = "pending"
        existing.error_message = None
        db.commit()
        pred_id = existing.prediction_id

    # Run analysis in background
    def _run():
        from app.services.analysis_service import analyze_image
        from app.database import SessionLocal
        with SessionLocal() as bg_db:
            try:
                analyze_image(
                    image_id=image_id,
                    db=bg_db,
                    conf_threshold=conf_threshold,
                    calibration_px_per_mm=calibration_px_per_mm,
                    triggered_by_user_id=current_user.user_id,
                )
            except Exception as e:
                logger.error(f"Background analysis failed for image {image_id}: {e}")

    background_tasks.add_task(_run)

    return {
        "message": "Analysis started",
        "prediction_id": pred_id,
        "image_id": image_id,
        "status": "pending",
    }


# ---------------------------------------------------------------------------
# Get prediction results
# ---------------------------------------------------------------------------
@router.get("/images/{image_id}/results")
def get_analysis_results(
    image_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get AI analysis results for an image."""
    image = db.query(ImageModel).filter(ImageModel.image_id == image_id).first()
    if not image:
        raise HTTPException(status_code=404, detail="Image not found")

    prediction = (
        db.query(AIPrediction)
        .filter(AIPrediction.image_id == image_id)
        .order_by(AIPrediction.created_at.desc())
        .first()
    )
    if not prediction:
        return {"status": "not_run", "message": "No analysis has been run for this image"}

    response: Dict[str, Any] = {
        "prediction_id": prediction.prediction_id,
        "image_id": image_id,
        "status": prediction.status,
        "has_crack": prediction.has_crack,
        "overall_confidence": prediction.overall_confidence,
        "damage_categories": prediction.damage_categories or [],
        "damage_category_scores": prediction.damage_category_scores or {},
        "bounding_boxes": prediction.bounding_boxes or [],
        "crack_pixel_count": prediction.crack_pixel_count,
        "total_pixel_count": prediction.total_pixel_count,
        "crack_coverage_ratio": prediction.crack_coverage_ratio,
        "inference_time_ms": prediction.inference_time_ms,
        "created_at": prediction.created_at.isoformat() if prediction.created_at else None,
        "error_message": prediction.error_message,
        "has_mask": prediction.mask_file_path is not None,
        "has_overlay": prediction.overlay_file_path is not None,
        "has_xai": prediction.xai_file_path is not None,
    }

    # Include geometry measurements
    meas = db.query(DamageMeasurement).filter(
        DamageMeasurement.prediction_id == prediction.prediction_id
    ).first()
    if meas:
        response["measurements"] = {
            "crack_length_px": meas.crack_length_px,
            "crack_width_px": meas.crack_width_px,
            "crack_area_px": meas.crack_area_px,
            "crack_orientation_deg": meas.crack_orientation_deg,
            "crack_density": meas.crack_density,
            "branching_count": meas.branching_count,
            "calibration_px_per_mm": meas.calibration_px_per_mm,
            "crack_length_mm": meas.crack_length_mm,
            "crack_width_mm": meas.crack_width_mm,
            "crack_area_mm2": meas.crack_area_mm2,
            "measurement_notes": meas.measurement_notes,
        }
    else:
        response["measurements"] = None

    # Include severity assessment
    sev = db.query(SeverityAssessment).filter(
        SeverityAssessment.prediction_id == prediction.prediction_id
    ).first()
    if sev:
        response["severity"] = {
            "severity_level": sev.severity_level,
            "severity_label": sev.severity_label,
            "severity_score": sev.severity_score,
            "maintenance_priority": sev.maintenance_priority,
            "severity_explanation": sev.severity_explanation,
            "is_reviewed": sev.is_reviewed,
            "engineer_severity_override": sev.engineer_severity_override,
            "engineer_notes": sev.engineer_notes,
        }
    else:
        response["severity"] = None

    return response


# ---------------------------------------------------------------------------
# Serve AI-generated images
# ---------------------------------------------------------------------------
@router.get("/images/{image_id}/mask")
def get_mask_image(
    image_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Stream the segmentation mask image."""
    return _serve_ai_image(image_id, "mask_file_path", db)


@router.get("/images/{image_id}/overlay")
def get_overlay_image(
    image_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Stream the detection overlay image."""
    return _serve_ai_image(image_id, "overlay_file_path", db)


@router.get("/images/{image_id}/xai")
def get_xai_image(
    image_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Stream the XAI visualization panel."""
    return _serve_ai_image(image_id, "xai_file_path", db)


def _serve_ai_image(image_id: int, field: str, db: Session):
    pred = db.query(AIPrediction).filter(AIPrediction.image_id == image_id).first()
    if not pred:
        raise HTTPException(status_code=404, detail="No analysis results found")
    file_rel = getattr(pred, field, None)
    if not file_rel:
        raise HTTPException(status_code=404, detail="File not available")
    full_path = settings.upload_path.parent / file_rel
    if not full_path.exists():
        raise HTTPException(status_code=404, detail="File not found on disk")
    media_type = "image/png" if str(full_path).endswith(".png") else "image/jpeg"
    return FileResponse(str(full_path), media_type=media_type)


# ---------------------------------------------------------------------------
# Engineer severity override
# ---------------------------------------------------------------------------
@router.put("/predictions/{prediction_id}/severity-override")
def override_severity(
    prediction_id: int,
    severity_level: int = Query(..., ge=0, le=4),
    notes: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("civil_engineer", "admin")),
):
    """Allow a civil engineer or admin to override the AI severity assessment."""
    sev = db.query(SeverityAssessment).filter(
        SeverityAssessment.prediction_id == prediction_id
    ).first()
    if not sev:
        raise HTTPException(status_code=404, detail="Severity assessment not found")

    from datetime import datetime
    sev.engineer_severity_override = severity_level
    sev.engineer_notes = notes
    sev.is_reviewed = True
    sev.reviewed_by = current_user.user_id
    sev.reviewed_at = datetime.utcnow()
    db.commit()
    db.refresh(sev)

    return {
        "message": "Severity override recorded",
        "prediction_id": prediction_id,
        "ai_severity_level": sev.severity_level,
        "engineer_severity_override": sev.engineer_severity_override,
        "is_reviewed": sev.is_reviewed,
    }


# ---------------------------------------------------------------------------
# Inspection-level analysis summary
# ---------------------------------------------------------------------------
@router.get("/inspections/{inspection_id}/summary")
def get_inspection_analysis_summary(
    inspection_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get aggregated AI analysis summary for all images in an inspection."""
    images = db.query(ImageModel).filter(ImageModel.inspection_id == inspection_id).all()
    if not images:
        return {"inspection_id": inspection_id, "image_count": 0, "analyzed_count": 0}

    image_ids = [img.image_id for img in images]
    predictions = (
        db.query(AIPrediction)
        .filter(
            AIPrediction.image_id.in_(image_ids),
            AIPrediction.status == "completed",
        )
        .all()
    )

    pred_ids = [p.prediction_id for p in predictions]
    severities = db.query(SeverityAssessment).filter(
        SeverityAssessment.prediction_id.in_(pred_ids)
    ).all()

    cracked_count = sum(1 for p in predictions if p.has_crack)
    max_severity = max((s.severity_level for s in severities), default=0)
    all_categories = []
    for p in predictions:
        if p.damage_categories:
            all_categories.extend(p.damage_categories)

    from collections import Counter
    cat_counts = dict(Counter(all_categories))

    return {
        "inspection_id": inspection_id,
        "image_count": len(images),
        "analyzed_count": len(predictions),
        "cracked_count": cracked_count,
        "max_severity_level": max_severity,
        "max_severity_label": {0: "No Visible Damage", 1: "Minor", 2: "Moderate", 3: "Severe", 4: "Critical"}.get(max_severity, "Unknown"),
        "damage_category_counts": cat_counts,
        "avg_confidence": round(
            sum(p.overall_confidence or 0 for p in predictions) / max(len(predictions), 1), 4
        ),
    }


# ---------------------------------------------------------------------------
# Model versions
# ---------------------------------------------------------------------------
@router.get("/models")
def list_model_versions(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """List registered AI model versions."""
    models = db.query(ModelVersion).order_by(ModelVersion.created_at.desc()).all()
    return [
        {
            "model_version_id": m.model_version_id,
            "model_name": m.model_name,
            "version_tag": m.version_tag,
            "architecture": m.architecture,
            "dataset": m.dataset,
            "is_active": m.is_active,
            "is_default": m.is_default,
            "box_map50": m.box_map50,
            "mask_map50": m.mask_map50,
            "pixel_iou": m.pixel_iou,
        }
        for m in models
    ]
