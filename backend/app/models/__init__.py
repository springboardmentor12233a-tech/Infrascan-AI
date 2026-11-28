from app.models.user import User, ALLOWED_ROLES
from app.models.audit_log import AuditLog
from app.models.asset import (
    InfrastructureAsset,
    ALLOWED_ASSET_TYPES,
    ALLOWED_MATERIAL_TYPES,
    ALLOWED_IMPORTANCE_LEVELS,
)
from app.models.inspection import Inspection, ALLOWED_INSPECTION_STATUSES
from app.models.image import Image, ALLOWED_IMAGE_SOURCES, ALLOWED_QUALITY_STATUSES

# M3/M4 models
from app.models.model_version import ModelVersion
from app.models.ai_prediction import AIPrediction, ALLOWED_DAMAGE_CATEGORIES
from app.models.damage_measurement import DamageMeasurement
from app.models.severity_assessment import SeverityAssessment, SEVERITY_LEVELS, PRIORITY_LEVELS
from app.models.maintenance_task import MaintenanceTask, TASK_STATUSES, TASK_PRIORITIES
from app.models.notification import Notification, NOTIFICATION_LEVELS, NOTIFICATION_TYPES
from app.models.report_record import ReportRecord, REPORT_FORMATS, REPORT_STATUSES

__all__ = [
    # Core models
    "User",
    "ALLOWED_ROLES",
    "AuditLog",
    "InfrastructureAsset",
    "ALLOWED_ASSET_TYPES",
    "ALLOWED_MATERIAL_TYPES",
    "ALLOWED_IMPORTANCE_LEVELS",
    "Inspection",
    "ALLOWED_INSPECTION_STATUSES",
    "Image",
    "ALLOWED_IMAGE_SOURCES",
    "ALLOWED_QUALITY_STATUSES",
    # M3/M4 models
    "ModelVersion",
    "AIPrediction",
    "ALLOWED_DAMAGE_CATEGORIES",
    "DamageMeasurement",
    "SeverityAssessment",
    "SEVERITY_LEVELS",
    "PRIORITY_LEVELS",
    "MaintenanceTask",
    "TASK_STATUSES",
    "TASK_PRIORITIES",
    "Notification",
    "NOTIFICATION_LEVELS",
    "NOTIFICATION_TYPES",
    "ReportRecord",
    "REPORT_FORMATS",
    "REPORT_STATUSES",
]
