from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field
from typing import List, Optional
from app.models.inspection_image import QualityStatus


class ImageOut(BaseModel):
    id: int
    inspection_id: int
    file_path: str
    original_filename: str
    md5_hash: str
    width: int
    height: int
    file_size_kb: float
    blur_score: Optional[float] = None
    brightness: Optional[float] = None
    quality_status: QualityStatus
    has_crack: Optional[bool] = None
    confidence_score: Optional[float] = None
    severity_level: Optional[str] = None
    severity_explanation: Optional[str] = None
    crack_type: Optional[str] = None
    crack_length_px: Optional[int] = None
    max_crack_width_px: Optional[float] = None
    avg_crack_width_px: Optional[float] = None
    crack_density_pct: Optional[float] = None
    crack_area_px: Optional[int] = None
    crack_length_mm: Optional[float] = None
    max_crack_width_mm: Optional[float] = None
    avg_crack_width_mm: Optional[float] = None
    crack_area_mm2: Optional[float] = None
    orientation_deg: Optional[float] = None
    branching_points: Optional[int] = None
    is_calibrated: bool = False
    calibration_method: str = "uncalibrated"
    calibration_mm_per_px: Optional[float] = None
    calibration_uncertainty_pct: Optional[float] = None
    bounding_boxes: Optional[str] = None
    damage_types: Optional[str] = None
    risk_score: Optional[float] = None
    gps_latitude: Optional[float] = None
    gps_longitude: Optional[float] = None
    gps_altitude: Optional[float] = None
    is_tiled: bool = False
    uploaded_at: datetime
    url: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class ChunkInitRequest(BaseModel):
    inspection_id: int = Field(..., description="Target inspection ID")
    filename: str = Field(..., description="Original image filename (e.g., drone_inspection_01.jpg)")
    total_chunks: int = Field(..., ge=1, description="Total number of chunks to be uploaded")
    total_size_bytes: int = Field(..., gt=0, description="Total expected file size in bytes")
    md5_hash: Optional[str] = Field(None, description="Optional expected MD5 checksum of full file")


class ChunkInitResponse(BaseModel):
    upload_id: str
    inspection_id: int
    filename: str
    total_chunks: int
    total_size_bytes: int
    message: str


class ChunkStatusResponse(BaseModel):
    upload_id: str
    inspection_id: int
    filename: str
    total_chunks: int
    received_chunks: List[int]
    is_ready_to_complete: bool


class ChunkCompleteRequest(BaseModel):
    upload_id: str = Field(..., description="Upload session UUID received during initialization")
