"""
Dashboard Router — provides aggregated data for role-specific dashboards.
"""
from fastapi import APIRouter, Depends
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models.user import User
from app.models.asset import InfrastructureAsset
from app.models.inspection import Inspection
from app.models.image import Image as ImageModel
from app.models.ai_prediction import AIPrediction
from app.models.severity_assessment import SeverityAssessment
from app.models.maintenance_task import MaintenanceTask
from app.models.audit_log import AuditLog
from app.models.notification import Notification

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/stats")
def get_dashboard_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Returns role-appropriate dashboard statistics.
    Each role gets data relevant to their responsibilities.
    """
    role = current_user.role
    uid = current_user.user_id
    data: dict = {"role": role}

    if role == "inspector":
        # Inspector: own inspection data
        my_inspections = db.query(Inspection).filter(Inspection.inspector_id == uid).all()
        insp_ids = [i.inspection_id for i in my_inspections]
        images = db.query(ImageModel).filter(ImageModel.inspection_id.in_(insp_ids)).all() if insp_ids else []
        img_ids = [im.image_id for im in images]
        predictions = db.query(AIPrediction).filter(
            AIPrediction.image_id.in_(img_ids),
            AIPrediction.status == "completed",
        ).all() if img_ids else []

        data.update({
            "total_assigned": len(my_inspections),
            "pending": sum(1 for i in my_inspections if i.status in ("assigned", "in_progress")),
            "completed": sum(1 for i in my_inspections if i.status in ("completed", "reviewed")),
            "total_images_uploaded": len(images),
            "defects_detected": sum(1 for p in predictions if p.has_crack),
            "inspections": [
                {
                    "inspection_id": i.inspection_id,
                    "asset_id": i.asset_id,
                    "status": i.status,
                    "inspection_date": i.inspection_date.isoformat(),
                }
                for i in sorted(my_inspections, key=lambda x: x.created_at, reverse=True)[:5]
            ],
        })

    elif role == "civil_engineer":
        # Civil Engineer: damage analysis focus
        total_preds = db.query(AIPrediction).filter(AIPrediction.status == "completed").count()
        cracked = db.query(AIPrediction).filter(
            AIPrediction.status == "completed", AIPrediction.has_crack == True
        ).count()
        severity_dist = dict(
            db.query(SeverityAssessment.severity_level, func.count())
            .group_by(SeverityAssessment.severity_level)
            .all()
        )
        pending_review = db.query(SeverityAssessment).filter(
            SeverityAssessment.severity_level >= 3,
            SeverityAssessment.is_reviewed == False,
        ).count()

        data.update({
            "total_analyzed_images": total_preds,
            "cracked_images": cracked,
            "severity_distribution": severity_dist,
            "pending_engineer_review": pending_review,
            "avg_confidence": db.query(func.avg(AIPrediction.overall_confidence))
                .filter(AIPrediction.status == "completed", AIPrediction.has_crack == True)
                .scalar() or 0.0,
        })

    elif role == "manager":
        # Manager: operations overview
        total_assets = db.query(InfrastructureAsset).count()
        total_inspections = db.query(Inspection).count()
        active_inspections = db.query(Inspection).filter(
            Inspection.status.in_(["assigned", "in_progress"])
        ).count()
        high_priority_tasks = db.query(MaintenanceTask).filter(
            MaintenanceTask.priority.in_(["high_priority", "urgent_engineering_review"]),
            MaintenanceTask.status != "completed",
        ).count()
        critical_findings = db.query(SeverityAssessment).filter(
            SeverityAssessment.severity_level >= 3
        ).count()

        data.update({
            "total_assets": total_assets,
            "total_inspections": total_inspections,
            "active_inspections": active_inspections,
            "high_priority_tasks": high_priority_tasks,
            "critical_findings": critical_findings,
            "completion_rate": round(
                db.query(Inspection).filter(Inspection.status.in_(["completed", "reviewed"])).count()
                / max(total_inspections, 1) * 100, 1
            ),
        })

    elif role == "admin":
        # Admin: system-wide overview
        data.update({
            "total_users": db.query(User).count(),
            "active_users": db.query(User).filter(User.is_active == True).count(),
            "total_assets": db.query(InfrastructureAsset).count(),
            "total_inspections": db.query(Inspection).count(),
            "total_images": db.query(ImageModel).count(),
            "total_predictions": db.query(AIPrediction).count(),
            "completed_predictions": db.query(AIPrediction).filter(AIPrediction.status == "completed").count(),
            "total_maintenance_tasks": db.query(MaintenanceTask).count(),
            "pending_tasks": db.query(MaintenanceTask).filter(MaintenanceTask.status == "pending").count(),
            "recent_audit_logs": [
                {
                    "action": log.action,
                    "entity_type": log.entity_type,
                    "created_at": log.created_at.isoformat(),
                }
                for log in db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(10).all()
            ],
        })

    else:
        # Maintenance engineer and others: minimal view
        my_tasks = db.query(MaintenanceTask).filter(
            MaintenanceTask.assigned_to == uid
        ).all()
        data.update({
            "total_assigned_tasks": len(my_tasks),
            "pending_tasks": sum(1 for t in my_tasks if t.status == "pending"),
            "in_progress_tasks": sum(1 for t in my_tasks if t.status == "in_progress"),
            "completed_tasks": sum(1 for t in my_tasks if t.status == "completed"),
        })

    # Unread notifications (all roles)
    data["unread_notifications"] = db.query(Notification).filter(
        Notification.user_id == uid,
        Notification.is_read == False,
    ).count()

    return data


@router.get("/assets/geospatial")
def get_geospatial_data(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Returns GeoJSON FeatureCollection of all assets with their latest damage severity.
    Used for the geographic damage map.
    """
    assets = db.query(InfrastructureAsset).all()
    features = []

    for asset in assets:
        # Get latest inspection for this asset
        latest_insp = (
            db.query(Inspection)
            .filter(Inspection.asset_id == asset.asset_id)
            .order_by(Inspection.inspection_date.desc())
            .first()
        )

        max_severity = 0
        inspection_count = db.query(Inspection).filter(Inspection.asset_id == asset.asset_id).count()

        if latest_insp:
            # Get max severity from latest inspection images
            img_ids = [
                img.image_id for img in
                db.query(ImageModel).filter(ImageModel.inspection_id == latest_insp.inspection_id).all()
            ]
            if img_ids:
                pred_ids = [
                    p.prediction_id for p in
                    db.query(AIPrediction).filter(
                        AIPrediction.image_id.in_(img_ids),
                        AIPrediction.status == "completed",
                    ).all()
                ]
                if pred_ids:
                    sev_query = db.query(func.max(SeverityAssessment.severity_level)).filter(
                        SeverityAssessment.prediction_id.in_(pred_ids)
                    ).scalar()
                    max_severity = sev_query or 0

        features.append({
            "type": "Feature",
            "geometry": {
                "type": "Point",
                "coordinates": [asset.longitude, asset.latitude],
            },
            "properties": {
                "asset_id": asset.asset_id,
                "name": asset.name,
                "asset_type": asset.asset_type,
                "material_type": asset.material_type,
                "importance_level": asset.importance_level,
                "address": asset.address,
                "inspection_count": inspection_count,
                "max_severity_level": max_severity,
                "max_severity_label": {
                    0: "No Damage", 1: "Minor", 2: "Moderate", 3: "Severe", 4: "Critical"
                }.get(max_severity, "Unknown"),
                "latest_inspection_date": latest_insp.inspection_date.isoformat() if latest_insp else None,
            },
        })

    return {"type": "FeatureCollection", "features": features}
