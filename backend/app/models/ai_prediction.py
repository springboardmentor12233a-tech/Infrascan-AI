"""
AI Predictions model — stores crack detection and damage classification results per image.
"""
from sqlalchemy import (
    Boolean, Column, DateTime, Float, ForeignKey, Integer, JSON, String, Text
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base

ALLOWED_DAMAGE_CATEGORIES = [
    "crack",
    "concrete_spalling",
    "surface_corrosion",
    "exposed_reinforcement",
    "pothole",
    "surface_deformation",
    "delamination",
    "water_leakage",
    "surface_deterioration",
    "material_erosion",
]

ALLOWED_PREDICTION_STATUSES = ["pending", "running", "completed", "failed"]


class AIPrediction(Base):
    """Stores crack detection and damage classification results for a single image."""
    __tablename__ = "ai_predictions"

    prediction_id = Column(Integer, primary_key=True, index=True)
    image_id = Column(
        Integer,
        ForeignKey("images.image_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    model_version_id = Column(
        Integer,
        ForeignKey("model_versions.model_version_id", ondelete="SET NULL"),
        nullable=True,
    )

    # Detection result metadata
    status = Column(String(20), nullable=False, default="pending")  # pending/running/completed/failed
    error_message = Column(Text, nullable=True)

    # Overall results
    has_crack = Column(Boolean, nullable=True)  # True if crack detected
    overall_confidence = Column(Float, nullable=True)  # 0.0–1.0
    damage_categories = Column(JSON, nullable=True)  # list of detected category names
    damage_category_scores = Column(JSON, nullable=True)  # {category: confidence}

    # Bounding boxes: list of {x1, y1, x2, y2, confidence, category}
    bounding_boxes = Column(JSON, nullable=True)

    # Segmentation mask path (relative)
    mask_file_path = Column(String(255), nullable=True)
    overlay_file_path = Column(String(255), nullable=True)   # Detection overlay image
    xai_file_path = Column(String(255), nullable=True)       # Grad-CAM / XAI visualization

    # Pixel coverage
    crack_pixel_count = Column(Integer, nullable=True)
    total_pixel_count = Column(Integer, nullable=True)
    crack_coverage_ratio = Column(Float, nullable=True)  # crack_pixel_count / total_pixel_count

    # Processing info
    inference_time_ms = Column(Float, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), onupdate=func.now(), nullable=True)

    # Relationships
    image = relationship("Image", back_populates="predictions")
    model_version = relationship("ModelVersion", back_populates="predictions")
    measurements = relationship("DamageMeasurement", back_populates="prediction", cascade="all, delete-orphan")
    severity = relationship("SeverityAssessment", back_populates="prediction", uselist=False, cascade="all, delete-orphan")
