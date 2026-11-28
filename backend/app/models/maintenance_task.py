"""
Maintenance Task model — stores maintenance work items and assignments.
"""
from sqlalchemy import Column, Date, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base

TASK_STATUSES = ["pending", "in_progress", "completed", "cancelled"]
TASK_PRIORITIES = [
    "routine_monitoring",
    "low_priority",
    "medium_priority",
    "high_priority",
    "urgent_engineering_review",
]


class MaintenanceTask(Base):
    """Maintenance work item linked to an inspection and optionally to a prediction."""
    __tablename__ = "maintenance_tasks"

    task_id = Column(Integer, primary_key=True, index=True)
    inspection_id = Column(
        Integer,
        ForeignKey("inspections.inspection_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    asset_id = Column(
        Integer,
        ForeignKey("infrastructure_assets.asset_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    prediction_id = Column(
        Integer,
        ForeignKey("ai_predictions.prediction_id", ondelete="SET NULL"),
        nullable=True,
    )

    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    priority = Column(String(30), nullable=False, default="routine_monitoring")
    status = Column(String(20), nullable=False, default="pending")

    # Assignment
    assigned_to = Column(
        Integer,
        ForeignKey("users.user_id", ondelete="SET NULL"),
        nullable=True,
    )
    created_by = Column(
        Integer,
        ForeignKey("users.user_id", ondelete="SET NULL"),
        nullable=True,
    )

    # Scheduling
    due_date = Column(Date, nullable=True)
    follow_up_inspection_date = Column(Date, nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), onupdate=func.now(), nullable=True)

    # Relationships
    inspection = relationship("Inspection", back_populates="maintenance_tasks")
    asset = relationship("InfrastructureAsset", back_populates="maintenance_tasks")
    assignee = relationship("User", foreign_keys=[assigned_to])
    creator = relationship("User", foreign_keys=[created_by])
