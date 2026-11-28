"""
Historical Comparison Router
Provides inspection-to-inspection comparison for the same asset.
"""
import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import and_

from app.database import get_db
from app.deps import get_current_user
from app.models.user import User
from app.models.inspection import Inspection
from app.models.image import Image as ImageModel
from app.models.ai_prediction import AIPrediction
from app.models.severity_assessment import SeverityAssessment
from app.models.damage_measurement import DamageMeasurement

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/history", tags=["Historical Comparison"])


@router.get("/assets/{asset_id}/inspections")
def get_asset_inspection_history(
    asset_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get all inspections for an asset with their analysis summaries, ordered by date."""
    inspections = (
        db.query(Inspection)
        .filter(Inspection.asset_id == asset_id)
        .order_by(Inspection.inspection_date.asc())
        .all()
    )

    if not inspections:
        return {"asset_id": asset_id, "inspections": [], "count": 0}

    timeline = []
    for insp in inspections:
        images = db.query(ImageModel).filter(ImageModel.inspection_id == insp.inspection_id).all()
        image_ids = [img.image_id for img in images]

        predictions = []
        if image_ids:
            predictions = (
                db.query(AIPrediction)
                .filter(AIPrediction.image_id.in_(image_ids), AIPrediction.status == "completed")
                .all()
            )

        pred_ids = [p.prediction_id for p in predictions]
        severities = []
        if pred_ids:
            severities = db.query(SeverityAssessment).filter(
                SeverityAssessment.prediction_id.in_(pred_ids)
            ).all()

        cracked_count = sum(1 for p in predictions if p.has_crack)
        max_severity = max((s.severity_level for s in severities), default=0)
        avg_confidence = (
            round(sum(p.overall_confidence or 0 for p in predictions) / len(predictions), 4)
            if predictions else 0.0
        )

        all_categories = []
        for p in predictions:
            if p.damage_categories:
                all_categories.extend(p.damage_categories)

        timeline.append({
            "inspection_id": insp.inspection_id,
            "inspection_date": insp.inspection_date.isoformat(),
            "status": insp.status,
            "inspector_id": insp.inspector_id,
            "image_count": len(images),
            "analyzed_count": len(predictions),
            "cracked_count": cracked_count,
            "max_severity_level": max_severity,
            "max_severity_label": {
                0: "No Visible Damage", 1: "Minor", 2: "Moderate",
                3: "Severe", 4: "Critical"
            }.get(max_severity, "Unknown"),
            "avg_confidence": avg_confidence,
            "damage_categories": list(set(all_categories)),
        })

    return {
        "asset_id": asset_id,
        "count": len(timeline),
        "inspections": timeline,
    }


@router.get("/compare")
def compare_inspections(
    inspection_a: int = Query(..., description="First (earlier) inspection ID"),
    inspection_b: int = Query(..., description="Second (later) inspection ID"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Compare two inspections of the same asset side-by-side.
    Returns severity changes, new defects, and measurement differences.
    """
    insp_a = db.query(Inspection).filter(Inspection.inspection_id == inspection_a).first()
    insp_b = db.query(Inspection).filter(Inspection.inspection_id == inspection_b).first()

    if not insp_a or not insp_b:
        raise HTTPException(status_code=404, detail="One or both inspections not found")

    if insp_a.asset_id != insp_b.asset_id:
        raise HTTPException(status_code=400, detail="Inspections must belong to the same asset")

    def _get_summary(insp_id):
        images = db.query(ImageModel).filter(ImageModel.inspection_id == insp_id).all()
        image_ids = [img.image_id for img in images]
        predictions = []
        if image_ids:
            predictions = (
                db.query(AIPrediction)
                .filter(AIPrediction.image_id.in_(image_ids), AIPrediction.status == "completed")
                .all()
            )
        pred_ids = [p.prediction_id for p in predictions]
        severities = []
        measurements_list = []
        if pred_ids:
            severities = db.query(SeverityAssessment).filter(
                SeverityAssessment.prediction_id.in_(pred_ids)
            ).all()
            measurements_list = db.query(DamageMeasurement).filter(
                DamageMeasurement.prediction_id.in_(pred_ids)
            ).all()

        cracked = sum(1 for p in predictions if p.has_crack)
        max_sev = max((s.severity_level for s in severities), default=0)
        avg_conf = (
            round(sum(p.overall_confidence or 0 for p in predictions) / len(predictions), 4)
            if predictions else 0.0
        )
        avg_coverage = (
            round(sum(p.crack_coverage_ratio or 0 for p in predictions) / len(predictions), 6)
            if predictions else 0.0
        )
        total_crack_area = sum(m.crack_area_px or 0 for m in measurements_list)
        avg_width = (
            round(sum(m.crack_width_px or 0 for m in measurements_list) / len(measurements_list), 2)
            if measurements_list else 0.0
        )

        cats = []
        for p in predictions:
            if p.damage_categories:
                cats.extend(p.damage_categories)

        return {
            "image_count": len(images),
            "analyzed_count": len(predictions),
            "cracked_count": cracked,
            "max_severity_level": max_sev,
            "avg_confidence": avg_conf,
            "avg_coverage_ratio": avg_coverage,
            "total_crack_area_px": total_crack_area,
            "avg_crack_width_px": avg_width,
            "damage_categories": list(set(cats)),
        }

    summary_a = _get_summary(inspection_a)
    summary_b = _get_summary(inspection_b)

    # Determine new defects in B that weren't in A
    cats_a = set(summary_a["damage_categories"])
    cats_b = set(summary_b["damage_categories"])
    new_defects = list(cats_b - cats_a)
    resolved_defects = list(cats_a - cats_b)

    severity_change = summary_b["max_severity_level"] - summary_a["max_severity_level"]
    if severity_change > 0:
        trend = "worsening"
    elif severity_change < 0:
        trend = "improving"
    else:
        trend = "stable"

    area_change = summary_b["total_crack_area_px"] - summary_a["total_crack_area_px"]

    return {
        "asset_id": insp_a.asset_id,
        "inspection_a": {
            "inspection_id": inspection_a,
            "date": insp_a.inspection_date.isoformat(),
            "status": insp_a.status,
            **summary_a,
        },
        "inspection_b": {
            "inspection_id": inspection_b,
            "date": insp_b.inspection_date.isoformat(),
            "status": insp_b.status,
            **summary_b,
        },
        "comparison": {
            "severity_change": severity_change,
            "severity_trend": trend,
            "crack_area_change_px": area_change,
            "new_defects": new_defects,
            "resolved_defects": resolved_defects,
            "note": "Visual comparison only. Accurate physical progression requires calibrated, aligned images.",
        },
    }
