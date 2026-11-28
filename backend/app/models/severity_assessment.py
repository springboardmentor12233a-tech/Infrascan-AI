"""
Severity Assessment model — stores damage severity per AI prediction.
"""
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base

SEVERITY_LEVELS = {
    0: "No Visible Damage",
    1: "Minor Damage",
    2: "Moderate Damage",
    3: "Severe Damage",
    4: "Critical / Requires Urgent Engineering Review",
}

PRIORITY_LEVELS = [
    "routine_monitoring",
    "low_priority",
    "medium_priority",
    "high_priority",
    "urgent_engineering_review",
]


class SeverityAssessment(Base):
    """Stores severity level and maintenance priority for a prediction."""
    __tablename__ = "severity_assessments"

    assessment_id = Column(Integer, primary_key=True, index=True)
    prediction_id = Column(
        Integer,
        ForeignKey("ai_predictions.prediction_id", ondelete="CASCADE"),
        nullable=False,
        unique=True,  # One assessment per prediction
        index=True,
    )

    # AI-computed severity
    severity_level = Column(Integer, nullable=False, default=0)  # 0–4
    severity_label = Column(String(80), nullable=False)
    severity_score = Column(Float, nullable=True)  # 0.0–100.0 composite score
    severity_explanation = Column(Text, nullable=True)  # Rule-by-rule explanation

    # Maintenance priority
    maintenance_priority = Column(String(30), nullable=False, default="routine_monitoring")

    # Engineer review / override
    is_reviewed = Column(Boolean, nullable=False, default=False)
    reviewed_by = Column(
        Integer,
        ForeignKey("users.user_id", ondelete="SET NULL"),
        nullable=True,
    )
    reviewed_at = Column(DateTime(timezone=True), nullable=True)
    engineer_severity_override = Column(Integer, nullable=True)  # 0–4 if overridden
    engineer_notes = Column(Text, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), onupdate=func.now(), nullable=True)

    # Relationships
    prediction = relationship("AIPrediction", back_populates="severity")
    reviewer = relationship("User", foreign_keys=[reviewed_by])
