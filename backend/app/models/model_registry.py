"""
app/models/model_registry.py – AI Model Registry Schema
Persists trained models, architecture tasks, versions, evaluation metrics, and production deployment status.
"""

from datetime import datetime
from sqlalchemy import Column, String, Text, DateTime
from app.database import Base


class ModelRegistry(Base):
    __tablename__ = "model_registry"

    id = Column(String(64), primary_key=True, index=True)
    name = Column(String(128), nullable=False)
    task = Column(String(64), nullable=False, default="binary_classification")
    version = Column(String(32), nullable=False, default="v1.0")
    weights_path = Column(String(256), nullable=False)
    dataset_version = Column(String(64), nullable=False, default="v1.0")
    metrics_json = Column(Text, nullable=True)  # JSON-encoded accuracy, f1, precision, latency, etc.
    status = Column(String(32), nullable=False, default="Evaluated")  # "Production", "Standby", "Evaluated", "Not evaluated"
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    deployed_at = Column(DateTime, nullable=True)
    previous_version_id = Column(String(64), nullable=True)

    def __repr__(self):
        return f"<ModelRegistry(id='{self.id}', name='{self.name}', status='{self.status}')>"
