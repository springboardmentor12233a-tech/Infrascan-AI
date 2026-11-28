"""
Damage Measurement model — stores crack geometry per AI prediction.
"""
from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base


class DamageMeasurement(Base):
    """Stores crack geometry measurements computed from segmentation masks."""
    __tablename__ = "damage_measurements"

    measurement_id = Column(Integer, primary_key=True, index=True)
    prediction_id = Column(
        Integer,
        ForeignKey("ai_predictions.prediction_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # Pixel-based measurements (always available when mask exists)
    crack_length_px = Column(Float, nullable=True)      # Skeleton-based length in pixels
    crack_width_px = Column(Float, nullable=True)       # Average width in pixels
    crack_area_px = Column(Integer, nullable=True)      # Total crack area in pixels
    crack_orientation_deg = Column(Float, nullable=True) # Dominant orientation 0–180°
    crack_density = Column(Float, nullable=True)        # crack_area / total_area
    branching_count = Column(Integer, nullable=True)    # Number of branch points

    # Real-world measurements (only when calibration scale is provided)
    calibration_px_per_mm = Column(Float, nullable=True)  # Calibration scale if provided
    crack_length_mm = Column(Float, nullable=True)      # Length in mm (calibrated only)
    crack_width_mm = Column(Float, nullable=True)       # Width in mm (calibrated only)
    crack_area_mm2 = Column(Float, nullable=True)       # Area in mm² (calibrated only)

    # Measurement notes
    measurement_notes = Column(Text, nullable=True)
    measurement_method = Column(String(50), nullable=True, default="opencv_skeleton")

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    # Relationships
    prediction = relationship("AIPrediction", back_populates="measurements")
