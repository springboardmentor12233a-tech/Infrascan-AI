"""
ModelVersion model — tracks AI model registry.
"""
from sqlalchemy import Boolean, Column, DateTime, Float, Integer, JSON, String, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base


class ModelVersion(Base):
    """Registry of AI model versions used for inference."""
    __tablename__ = "model_versions"

    model_version_id = Column(Integer, primary_key=True, index=True)
    model_name = Column(String(100), nullable=False)         # e.g., "YOLOv8-seg"
    version_tag = Column(String(50), nullable=False)         # e.g., "v1.0", "yolov8n-seg"
    model_type = Column(String(50), nullable=False)          # "segmentation", "classification", "detection"
    architecture = Column(String(100), nullable=True)        # e.g., "YOLOv8n"
    dataset = Column(String(200), nullable=True)             # e.g., "SDNET2018"
    weight_file_path = Column(String(500), nullable=True)    # Relative path to .pt file
    is_active = Column(Boolean, nullable=False, default=True)
    is_default = Column(Boolean, nullable=False, default=False)

    # Evaluation metrics (from M2 results)
    box_precision = Column(Float, nullable=True)
    box_recall = Column(Float, nullable=True)
    box_map50 = Column(Float, nullable=True)
    box_map50_95 = Column(Float, nullable=True)
    mask_precision = Column(Float, nullable=True)
    mask_recall = Column(Float, nullable=True)
    mask_map50 = Column(Float, nullable=True)
    mask_map50_95 = Column(Float, nullable=True)
    pixel_iou = Column(Float, nullable=True)
    notes = Column(Text, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    # Relationships
    predictions = relationship("AIPrediction", back_populates="model_version")
