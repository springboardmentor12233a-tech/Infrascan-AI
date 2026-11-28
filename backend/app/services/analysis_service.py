"""
AI Analysis Service
Orchestrates: inference → geometry → severity → XAI visualization → DB persistence.
"""
import logging
from datetime import datetime
from pathlib import Path
from typing import Optional

import cv2
from sqlalchemy.orm import Session

from app.ai.inference import run_inference
from app.ai.geometry import compute_crack_geometry
from app.ai.severity import assess_severity
from app.ai.xai import generate_xai_visualization, save_mask, save_visualization
from app.config import settings
from app.models.ai_prediction import AIPrediction
from app.models.damage_measurement import DamageMeasurement
from app.models.severity_assessment import SeverityAssessment
from app.models.image import Image as ImageModel
from app.models.model_version import ModelVersion
from app.services.notification_service import create_notification

logger = logging.getLogger(__name__)


def analyze_image(
    image_id: int,
    db: Session,
    conf_threshold: float = 0.25,
    calibration_px_per_mm: Optional[float] = None,
    triggered_by_user_id: Optional[int] = None,
) -> AIPrediction:
    """
    Full AI analysis pipeline for a single image.

    Steps:
      1. Load image from disk
      2. Run YOLO inference (crack detection + segmentation)
      3. Compute crack geometry from mask
      4. Assess damage severity
      5. Generate XAI visualization
      6. Save all results to database
      7. Create notifications if critical findings

    Returns the AIPrediction ORM object.
    """
    # --- Load image ---
    image_record = db.query(ImageModel).filter(ImageModel.image_id == image_id).first()
    if not image_record:
        raise ValueError(f"Image {image_id} not found in database")

    # Resolve absolute file path
    img_path = _resolve_path(image_record.file_path)
    if not img_path.exists():
        raise FileNotFoundError(f"Image file not found: {img_path}")

    img_bgr = cv2.imread(str(img_path))
    if img_bgr is None:
        raise ValueError(f"Failed to read image file: {img_path}")

    # --- Create/update prediction record ---
    # Check if prediction already exists
    existing = (
        db.query(AIPrediction)
        .filter(AIPrediction.image_id == image_id)
        .first()
    )
    if existing:
        prediction = existing
    else:
        prediction = AIPrediction(image_id=image_id)
        db.add(prediction)

    prediction.status = "running"
    db.commit()
    db.refresh(prediction)

    try:
        # --- Get model version ---
        model_ver = db.query(ModelVersion).filter(ModelVersion.is_default == True).first()
        weight_path = None
        if model_ver and model_ver.weight_file_path:
            weight_path = model_ver.weight_file_path
            # Try to resolve relative to backend dir
            wp = Path(weight_path)
            if not wp.is_absolute():
                wp = settings.upload_path.parent / wp
            if wp.exists():
                weight_path = str(wp)
            else:
                weight_path = model_ver.weight_file_path  # let inference handle

        # --- Step 1: Run inference ---
        logger.info(f"Running inference on image {image_id}")
        infer_result = run_inference(
            image_bgr=img_bgr,
            weight_path=weight_path,
            conf_threshold=conf_threshold,
        )

        # --- Step 2: Crack geometry ---
        geometry = None
        if infer_result.mask_array is not None and infer_result.crack_pixel_count > 0:
            geometry = compute_crack_geometry(
                mask=infer_result.mask_array,
                calibration_px_per_mm=calibration_px_per_mm,
            )

        # --- Step 3: Severity assessment ---
        # Get asset info for context
        from app.models.inspection import Inspection
        from app.models.asset import InfrastructureAsset
        insp = db.query(Inspection).filter(
            Inspection.inspection_id == image_record.inspection_id
        ).first()
        asset = db.query(InfrastructureAsset).filter(
            InfrastructureAsset.asset_id == insp.asset_id
        ).first() if insp else None

        severity_result = assess_severity(
            has_crack=infer_result.has_crack,
            overall_confidence=infer_result.overall_confidence,
            damage_categories=infer_result.damage_categories,
            damage_category_scores=infer_result.damage_category_scores,
            crack_coverage_ratio=infer_result.crack_coverage_ratio,
            crack_length_px=geometry.crack_length_px if geometry else 0.0,
            crack_width_px=geometry.crack_width_px if geometry else 0.0,
            material_type=asset.material_type if asset else None,
            importance_level=asset.importance_level if asset else None,
        )

        # --- Step 4: Save mask + overlay + XAI images ---
        base_dir = settings.upload_path.parent / "ai_results" / str(image_id)
        base_dir.mkdir(parents=True, exist_ok=True)

        mask_path = None
        overlay_path = None
        xai_path = None

        if infer_result.mask_array is not None and infer_result.crack_pixel_count > 0:
            m_path = base_dir / "mask.png"
            if save_mask(infer_result.mask_array, m_path):
                mask_path = str(m_path.relative_to(settings.upload_path.parent))

        if infer_result.overlay_array is not None:
            o_path = base_dir / "overlay.jpg"
            if save_visualization(infer_result.overlay_array, o_path):
                overlay_path = str(o_path.relative_to(settings.upload_path.parent))

        # XAI composite panel
        xai_img = generate_xai_visualization(
            original_bgr=img_bgr,
            mask=infer_result.mask_array,
            overlay_bgr=infer_result.overlay_array,
            damage_categories=infer_result.damage_categories,
            damage_scores=infer_result.damage_category_scores,
            severity_level=severity_result.severity_level,
            severity_label=severity_result.severity_label,
            overall_confidence=infer_result.overall_confidence,
            crack_coverage_ratio=infer_result.crack_coverage_ratio,
        )
        x_path = base_dir / "xai.jpg"
        if save_visualization(xai_img, x_path):
            xai_path = str(x_path.relative_to(settings.upload_path.parent))

        # --- Step 5: Update prediction record ---
        prediction.status = "completed"
        prediction.has_crack = infer_result.has_crack
        prediction.overall_confidence = infer_result.overall_confidence
        prediction.damage_categories = infer_result.damage_categories
        prediction.damage_category_scores = infer_result.damage_category_scores
        prediction.bounding_boxes = infer_result.bounding_boxes
        prediction.mask_file_path = mask_path
        prediction.overlay_file_path = overlay_path
        prediction.xai_file_path = xai_path
        prediction.crack_pixel_count = infer_result.crack_pixel_count
        prediction.total_pixel_count = infer_result.total_pixel_count
        prediction.crack_coverage_ratio = infer_result.crack_coverage_ratio
        prediction.inference_time_ms = infer_result.inference_time_ms
        prediction.error_message = infer_result.error
        if model_ver:
            prediction.model_version_id = model_ver.model_version_id

        db.commit()
        db.refresh(prediction)

        # --- Step 6: Save geometry ---
        if geometry:
            # Remove old measurement if re-running
            existing_meas = (
                db.query(DamageMeasurement)
                .filter(DamageMeasurement.prediction_id == prediction.prediction_id)
                .first()
            )
            if existing_meas:
                db.delete(existing_meas)

            meas = DamageMeasurement(
                prediction_id=prediction.prediction_id,
                crack_length_px=geometry.crack_length_px,
                crack_width_px=geometry.crack_width_px,
                crack_area_px=geometry.crack_area_px,
                crack_orientation_deg=geometry.crack_orientation_deg,
                crack_density=geometry.crack_density,
                branching_count=geometry.branching_count,
                calibration_px_per_mm=geometry.calibration_px_per_mm,
                crack_length_mm=geometry.crack_length_mm,
                crack_width_mm=geometry.crack_width_mm,
                crack_area_mm2=geometry.crack_area_mm2,
                measurement_notes=geometry.measurement_notes,
                measurement_method=geometry.measurement_method,
            )
            db.add(meas)

        # --- Step 7: Save severity ---
        existing_sev = (
            db.query(SeverityAssessment)
            .filter(SeverityAssessment.prediction_id == prediction.prediction_id)
            .first()
        )
        if existing_sev:
            existing_sev.severity_level = severity_result.severity_level
            existing_sev.severity_label = severity_result.severity_label
            existing_sev.severity_score = severity_result.severity_score
            existing_sev.severity_explanation = severity_result.explanation
            existing_sev.maintenance_priority = severity_result.maintenance_priority
        else:
            sev = SeverityAssessment(
                prediction_id=prediction.prediction_id,
                severity_level=severity_result.severity_level,
                severity_label=severity_result.severity_label,
                severity_score=severity_result.severity_score,
                severity_explanation=severity_result.explanation,
                maintenance_priority=severity_result.maintenance_priority,
            )
            db.add(sev)

        db.commit()
        db.refresh(prediction)

        # --- Step 8: Notifications ---
        if triggered_by_user_id and infer_result.has_crack:
            level = "critical" if severity_result.severity_level >= 4 else \
                    "high" if severity_result.severity_level >= 3 else \
                    "medium" if severity_result.severity_level >= 2 else "info"

            notif_type = "engineering_review_required" if severity_result.severity_level >= 4 else \
                         "severe_damage" if severity_result.severity_level >= 3 else "damage_detected"

            create_notification(
                db=db,
                user_id=triggered_by_user_id,
                notification_type=notif_type,
                level=level,
                title=f"Damage Detected — {severity_result.severity_label}",
                message=severity_result.explanation[:300],
                entity_type="image",
                entity_id=image_id,
                link_url=f"/inspections/{image_record.inspection_id}",
            )

        logger.info(
            f"Analysis complete for image {image_id}: "
            f"severity={severity_result.severity_level}, "
            f"confidence={infer_result.overall_confidence:.2%}, "
            f"inference={infer_result.inference_time_ms}ms"
        )
        return prediction

    except Exception as e:
        prediction.status = "failed"
        prediction.error_message = str(e)
        db.commit()
        logger.exception(f"Analysis failed for image {image_id}: {e}")
        raise


def _resolve_path(relative_path: str) -> Path:
    """Resolve a relative storage path to absolute."""
    p = Path(relative_path)
    if p.is_absolute():
        return p
    # Relative paths are stored from backend root (e.g., storage/uploads/...)
    return settings.upload_path.parent / p
