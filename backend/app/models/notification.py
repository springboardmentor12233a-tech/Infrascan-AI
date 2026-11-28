"""
Notification model — in-app alert and notification system.
"""
from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base

NOTIFICATION_LEVELS = ["info", "low", "medium", "high", "critical"]
NOTIFICATION_TYPES = [
    "inspection_assigned",
    "inspection_completed",
    "damage_detected",
    "severe_damage",
    "engineering_review_required",
    "maintenance_task_assigned",
    "maintenance_deadline_approaching",
    "report_generated",
    "follow_up_required",
    "system",
]


class Notification(Base):
    """In-app notification for a user."""
    __tablename__ = "notifications"

    notification_id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer,
        ForeignKey("users.user_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    notification_type = Column(String(50), nullable=False)
    level = Column(String(20), nullable=False, default="info")
    title = Column(String(200), nullable=False)
    message = Column(Text, nullable=False)

    # Related entity link (optional)
    entity_type = Column(String(50), nullable=True)   # e.g., "inspection", "asset", "task"
    entity_id = Column(Integer, nullable=True)
    link_url = Column(String(500), nullable=True)     # Frontend URL to navigate to

    # Read tracking
    is_read = Column(Boolean, nullable=False, default=False)
    read_at = Column(DateTime(timezone=True), nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    # Relationships
    user = relationship("User", back_populates="notifications")
