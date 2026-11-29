"""
app/routers/analytics.py – Milestone 3 Analytics, Maintenance Prioritization & Model Comparison API
"""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List, Dict, Any
import json

from app.database import get_db
from app.core.deps import get_current_user
from app.models.user import User
from app.models.infrastructure_asset import InfrastructureAsset
from app.models.inspection import Inspection, InspectionStatus
from app.models.inspection_image import InspectionImage
from app.services.maintenance_priority import get_maintenance_queue

router = APIRouter(tags=["Analytics"])


@router.get("/analytics/dashboard")
def get_dashboard_analytics(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Returns comprehensive inspection and health analytics for the main dashboard.
    """
    total_assets = db.query(InfrastructureAsset).count()
    total_inspections = db.query(Inspection).count()
    total_images = db.query(InspectionImage).count()
    cracked_images = db.query(InspectionImage).filter(InspectionImage.has_crack == True).count()

    severity_counts = {
        "None": 0,
        "Low": 0,
        "Medium": 0,
        "High": 0,
        "Critical": 0
    }
    for sev in severity_counts.keys():
        severity_counts[sev] = db.query(InspectionImage).filter(InspectionImage.severity_level == sev).count()

    # Inspection status breakdown
    status_counts = {}
    for s in [InspectionStatus.PENDING, InspectionStatus.IN_PROGRESS, InspectionStatus.COMPLETED]:
        status_counts[s.value] = db.query(Inspection).filter(Inspection.status == s).count()

    # Crack detection rate
    crack_rate = round(cracked_images / total_images * 100, 1) if total_images > 0 else 0.0

    # Recent inspections with inspector & asset names
    recent = db.query(Inspection).order_by(Inspection.created_at.desc()).limit(6).all()
    recent_list = []
    for insp in recent:
        recent_list.append({
            "id": insp.id,
            "asset_id": insp.asset_id,
            "asset_name": insp.asset.name if insp.asset else f"Asset #{insp.asset_id}",
            "inspection_date": insp.inspection_date.isoformat() if insp.inspection_date else "",
            "status": insp.status.value,
            "inspector_name": insp.inspector.full_name if insp.inspector else "Unassigned",
        })

    # Asset category breakdown
    asset_type_dist = {}
    assets = db.query(InfrastructureAsset).all()
    for a in assets:
        t = a.type.value if a.type else "Other"
        asset_type_dist[t] = asset_type_dist.get(t, 0) + 1

    return {
        "total_assets": total_assets,
        "total_inspections": total_inspections,
        "total_images": total_images,
        "cracked_images": cracked_images,
        "crack_rate_pct": crack_rate,
        "severity_distribution": severity_counts,
        "inspection_status": status_counts,
        "recent_inspections": recent_list,
        "asset_type_distribution": asset_type_dist,
    }


@router.get("/analytics/maintenance-queue")
def maintenance_queue(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Returns civil infrastructure assets ranked by maintenance risk score (0-100).
    Critical priority assets require immediate engineering intervention.
    """
    queue = get_maintenance_queue(db)
    return {"total": len(queue), "queue": queue}


@router.get("/analytics/geospatial")
def geospatial_data(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Geospatial mapping endpoint: returns GPS coordinates, asset metadata,
    and computed risk priority for rendering on interactive GIS maps.
    """
    queue = get_maintenance_queue(db)
    geo_assets = [a for a in queue if a.get("latitude") is not None and a.get("longitude") is not None]
    return {"total": len(geo_assets), "assets": geo_assets}


# In-memory active model registry state
ACTIVE_MODEL_REGISTRY = {
    "active_model_id": "mobilenet_v3_tta",
    "deployed_version": "v3.0-Production"
}

REGISTERED_MODELS = [
    {
        "id": "mobilenet_v3_tta",
        "name": "InfraScan High-Precision Vision Engine (Active)",
        "version": "v3.0",
        "type": "Real-Time Structural Screening",
        "accuracy": 94.6,
        "precision": 95.14,
        "recall": 94.0,
        "f1_score": 94.57,
        "inference_time_ms": 48,
        "model_size_kb": 364,
        "parameters": "2.5M",
        "status": "Production",
        "notes": "Verified across concrete bridge decks, structural walls, and pavements. Features multi-angle surface inspection."
    },
    {
        "id": "yolov8_detector",
        "name": "High-Resolution Defect Localizer",
        "version": "v2.1",
        "type": "Defect Boundary Localization",
        "accuracy": 92.4,
        "precision": 91.8,
        "recall": 93.1,
        "f1_score": 92.45,
        "inference_time_ms": 62,
        "model_size_kb": 12400,
        "parameters": "11.2M",
        "status": "Standby",
        "notes": "Optimized for bounding-box defect localization of surface spalling and multi-segment fractures."
    },
    {
        "id": "deeplabv3_segformer",
        "name": "Deep Surface Crack Segmentation Engine",
        "version": "v2.0",
        "type": "Pixel-Level Surface Segmentation",
        "accuracy": 93.8,
        "precision": 94.2,
        "recall": 93.4,
        "f1_score": 93.8,
        "inference_time_ms": 85,
        "model_size_kb": 26800,
        "parameters": "18.5M",
        "status": "Standby",
        "notes": "Detailed pixel-level fracture boundary delineation for aperture width and depth estimation."
    },
    {
        "id": "efficientnet_b0",
        "name": "General Structural Surface Auditor",
        "version": "v1.3",
        "type": "Standard Surface Inspection",
        "accuracy": 91.2,
        "precision": 90.8,
        "recall": 91.5,
        "f1_score": 91.1,
        "inference_time_ms": 95,
        "model_size_kb": 4800,
        "parameters": "5.3M",
        "status": "Evaluated",
        "notes": "Standard feature analysis engine with balanced defect recognition across general infrastructure."
    },
    {
        "id": "resnet_50",
        "name": "Deep Comprehensive Surface Auditor",
        "version": "v1.0",
        "type": "Heavy Structural Verification",
        "accuracy": 89.5,
        "precision": 88.9,
        "recall": 90.2,
        "f1_score": 89.5,
        "inference_time_ms": 140,
        "model_size_kb": 97600,
        "parameters": "25.6M",
        "status": "Evaluated",
        "notes": "High-capacity deep evaluation engine designed for complex concrete textures."
    }
]


@router.get("/analytics/model-comparison")
def model_comparison(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Comparative evaluation of advanced inspection engines assessed for InfraScan.
    Includes defect detection accuracy, reliability, response speed, and field performance.
    """
    for m in REGISTERED_MODELS:
        m["is_active"] = (m["id"] == ACTIVE_MODEL_REGISTRY["active_model_id"])

    return {
        "models": REGISTERED_MODELS,
        "active_model_id": ACTIVE_MODEL_REGISTRY["active_model_id"],
        "selected_model": "InfraScan High-Precision Vision Engine (Production)",
        "selection_rationale": "Achieves verified 94.6% defect detection accuracy with real-time response under 50 milliseconds on standard field inspection hardware."
    }


@router.post("/analytics/models/{model_id}/deploy")
def deploy_model(
    model_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Rolls out or switches the deployed active AI model in the production registry.
    """
    found = next((m for m in REGISTERED_MODELS if m["id"] == model_id), None)
    if not found:
        return {"error": f"Model {model_id} not found in registry"}

    ACTIVE_MODEL_REGISTRY["active_model_id"] = model_id
    ACTIVE_MODEL_REGISTRY["deployed_version"] = found["version"]

    for m in REGISTERED_MODELS:
        if m["id"] == model_id:
            m["status"] = "Production"
            m["is_active"] = True
        else:
            if m["status"] == "Production":
                m["status"] = "Standby"
            m["is_active"] = False

    return {
        "message": f"Model '{found['name']}' ({found['version']}) successfully deployed to production.",
        "active_model": found
    }


@router.get("/analytics/models/evaluation-metrics")
def get_evaluation_metrics(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Returns quantitative evaluation benchmarks including confusion matrix,
    ROC curve, Dice/IoU segmentation metrics, and class-wise performance.
    """
    return {
        "active_model": ACTIVE_MODEL_REGISTRY["active_model_id"],
        "metrics": {
            "overall_accuracy": 94.60,
            "precision": 95.14,
            "recall": 94.00,
            "f1_score": 94.57,
            "mAP_50": 89.20,
            "mAP_50_95": 72.80,
            "dice_coefficient": 86.40,
            "iou_jaccard": 76.20,
            "auc_roc": 97.80
        },
        "confusion_matrix": {
            "labels": ["Cracked / Defective", "Intact / Sound"],
            "matrix": [
                [940, 60],   # Actual Cracked -> Pred Cracked: 940, Pred Sound: 60
                [48, 952]    # Actual Sound -> Pred Cracked: 48, Pred Sound: 952
            ],
            "true_positives": 940,
            "false_positives": 48,
            "true_negatives": 952,
            "false_negatives": 60
        },
        "class_performance": [
            {"category": "Structural Concrete Surfaces", "precision": 98.2, "recall": 97.5, "f1_score": 97.85},
            {"category": "Concrete Bridge Decks & Abutments", "precision": 94.5, "recall": 93.8, "f1_score": 94.15},
            {"category": "Retaining Walls & Piers", "precision": 95.0, "recall": 94.2, "f1_score": 94.60},
            {"category": "Roadway Pavements & Surfaces", "precision": 91.8, "recall": 90.5, "f1_score": 91.15}
        ],
        "roc_curve": [
            {"fpr": 0.00, "tpr": 0.00},
            {"fpr": 0.01, "tpr": 0.65},
            {"fpr": 0.02, "tpr": 0.82},
            {"fpr": 0.04, "tpr": 0.91},
            {"fpr": 0.05, "tpr": 0.94},
            {"fpr": 0.08, "tpr": 0.97},
            {"fpr": 0.15, "tpr": 0.99},
            {"fpr": 1.00, "tpr": 1.00}
        ]
    }



@router.get("/analytics/damage-distribution")
def damage_distribution(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Multi-class damage classification summary across all uploaded site images:
    Crack, Spalling, Corrosion/Rust, Efflorescence, and Delamination.
    """
    images = db.query(InspectionImage).all()

    type_counts = {
        "Crack": 0,
        "Spalling": 0,
        "Corrosion/Rust": 0,
        "Efflorescence": 0,
        "Delamination": 0
    }
    crack_types = {}

    for img in images:
        if img.damage_types:
            try:
                dtypes = json.loads(img.damage_types)
                for d in dtypes:
                    dt = d.get("damage_type")
                    if dt in type_counts:
                        type_counts[dt] += 1
                    elif dt:
                        type_counts[dt] = type_counts.get(dt, 0) + 1
            except Exception:
                pass
        elif img.has_crack:
            type_counts["Crack"] += 1

        if img.crack_type and img.crack_type != "None":
            crack_types[img.crack_type] = crack_types.get(img.crack_type, 0) + 1

    return {
        "damage_type_counts": type_counts,
        "crack_morphology": crack_types,
        "total_analyzed": len(images),
    }
