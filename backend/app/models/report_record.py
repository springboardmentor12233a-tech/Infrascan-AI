"""
Report Record model — tracks generated inspection reports.
"""
from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from app.database import Base

REPORT_FORMATS = ["pdf", "csv", "excel", "json"]
REPORT_STATUSES = ["pending", "generating", "completed", "failed"]


class ReportRecord(Base):
    """Metadata for a generated inspection report."""
    __tablename__ = "report_records"

    report_id = Column(Integer, primary_key=True, index=True)
    inspection_id = Column(
        Integer,
        ForeignKey("inspections.inspection_id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    generated_by = Column(
        Integer,
        ForeignKey("users.user_id", ondelete="SET NULL"),
        nullable=True,
    )
    report_format = Column(String(10), nullable=False)   # pdf / csv / excel / json
    status = Column(String(20), nullable=False, default="pending")
    file_path = Column(String(500), nullable=True)       # Relative path to report file
    file_size_bytes = Column(Integer, nullable=True)
    error_message = Column(Text, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    completed_at = Column(DateTime(timezone=True), nullable=True)

    # Relationships
    inspection = relationship("Inspection", back_populates="reports")
    generator = relationship("User", foreign_keys=[generated_by])
