"""
Notification Service — creates and manages in-app notifications.
"""
from typing import Optional
from sqlalchemy.orm import Session
from app.models.notification import Notification


def create_notification(
    db: Session,
    user_id: int,
    notification_type: str,
    level: str,
    title: str,
    message: str,
    entity_type: Optional[str] = None,
    entity_id: Optional[int] = None,
    link_url: Optional[str] = None,
) -> Notification:
    """Create a new in-app notification for a user."""
    notif = Notification(
        user_id=user_id,
        notification_type=notification_type,
        level=level,
        title=title,
        message=message,
        entity_type=entity_type,
        entity_id=entity_id,
        link_url=link_url,
        is_read=False,
    )
    db.add(notif)
    db.commit()
    db.refresh(notif)
    return notif


def notify_inspection_assigned(db: Session, inspector_id: int, inspection_id: int, asset_name: str):
    return create_notification(
        db=db,
        user_id=inspector_id,
        notification_type="inspection_assigned",
        level="info",
        title="New Inspection Assigned",
        message=f"You have been assigned to inspect: {asset_name}",
        entity_type="inspection",
        entity_id=inspection_id,
        link_url=f"/inspections/{inspection_id}",
    )


def notify_inspection_completed(db: Session, manager_ids: list, inspection_id: int, asset_name: str):
    for uid in manager_ids:
        create_notification(
            db=db,
            user_id=uid,
            notification_type="inspection_completed",
            level="info",
            title="Inspection Completed",
            message=f"Inspection for {asset_name} has been marked as completed.",
            entity_type="inspection",
            entity_id=inspection_id,
            link_url=f"/inspections/{inspection_id}",
        )


def notify_report_generated(db: Session, user_id: int, inspection_id: int, report_format: str):
    return create_notification(
        db=db,
        user_id=user_id,
        notification_type="report_generated",
        level="info",
        title="Report Ready",
        message=f"Your inspection report ({report_format.upper()}) has been generated and is ready to download.",
        entity_type="inspection",
        entity_id=inspection_id,
        link_url=f"/inspections/{inspection_id}",
    )
