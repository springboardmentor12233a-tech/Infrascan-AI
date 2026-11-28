"""
InfraScan AI Inference Engine
Handles crack detection, segmentation, and damage classification using YOLOv8.

Design:
- Loads YOLOv8 segmentation model from configured path.
- Falls back to yolov8n-seg pretrained if local weights not found.
- Returns structured InferenceResult with detection boxes, masks, categories, confidence.
- Standalone module — no FastAPI/DB dependency.
"""
import logging
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import cv2
import numpy as np

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# SDNET2018-based damage category mapping
# YOLOv8 trained on SDNET2018 detects "crack" as class 0.
# We extend classification post-inference using image analysis heuristics.
# ---------------------------------------------------------------------------
YOLO_CLASS_MAP = {
    0: "crack",
}

DAMAGE_CATEGORY_DISPLAY = {
    "crack": "Crack",
    "concrete_spalling": "Concrete Spalling",
    "surface_corrosion": "Surface Corrosion",
    "exposed_reinforcement": "Exposed Reinforcement",
    "pothole": "Pothole",
    "surface_deformation": "Surface Deformation",
    "delamination": "Delamination",
    "water_leakage": "Water Leakage / Staining",
    "surface_deterioration": "Surface Deterioration",
    "material_erosion": "Material Erosion",
}


@dataclass
class DetectionBox:
    """Single bounding box detection result."""
    x1: float
    y1: float
    x2: float
    y2: float
    confidence: float
    category: str
    class_id: int


@dataclass
class InferenceResult:
    """Full inference output for a single image."""
    has_crack: bool
    overall_confidence: float
    damage_categories: List[str]
    damage_category_scores: Dict[str, float]
    bounding_boxes: List[Dict]
    mask_array: Optional[np.ndarray]        # Binary mask (H x W, uint8, 0 or 255)
    overlay_array: Optional[np.ndarray]     # BGR image with overlay drawn
    crack_pixel_count: int
    total_pixel_count: int
    crack_coverage_ratio: float
    inference_time_ms: float
    model_used: str
    error: Optional[str] = None


# ---------------------------------------------------------------------------
# Model loader (singleton per process)
# ---------------------------------------------------------------------------
_model_instance = None
_model_path_loaded: Optional[str] = None


def _load_model(weight_path: Optional[str] = None):
    """Load YOLOv8 segmentation model. Returns model or None on failure."""
    global _model_instance, _model_path_loaded

    # Return cached model if same path
    if _model_instance is not None and _model_path_loaded == weight_path:
        return _model_instance

    try:
        from ultralytics import YOLO  # type: ignore

        if weight_path and Path(weight_path).exists():
            logger.info(f"Loading YOLOv8 model from: {weight_path}")
            model = YOLO(weight_path)
            _model_path_loaded = weight_path
        else:
            # Fallback: use pretrained yolov8n-seg from Ultralytics hub
            logger.warning(
                f"Model weights not found at '{weight_path}'. "
                "Falling back to pretrained yolov8n-seg (crack detection only)."
            )
            model = YOLO("yolov8n-seg.pt")
            _model_path_loaded = "yolov8n-seg.pt"

        _model_instance = model
        logger.info(f"Model loaded successfully: {_model_path_loaded}")
        return model

    except ImportError:
        logger.error("ultralytics package not installed. Run: pip install ultralytics")
        return None
    except Exception as e:
        logger.error(f"Failed to load YOLO model: {e}")
        return None


# ---------------------------------------------------------------------------
# Core inference function
# ---------------------------------------------------------------------------
def run_inference(
    image_bgr: np.ndarray,
    weight_path: Optional[str] = None,
    conf_threshold: float = 0.25,
    iou_threshold: float = 0.45,
    image_size: int = 640,
) -> InferenceResult:
    """
    Run crack detection + segmentation on a BGR image array.

    Args:
        image_bgr: OpenCV BGR image (numpy array).
        weight_path: Path to YOLOv8 .pt weights file (None = fallback).
        conf_threshold: Confidence threshold for detections (default 0.25 from M2).
        iou_threshold: NMS IoU threshold.
        image_size: Inference image size for YOLO.

    Returns:
        InferenceResult with all detection details.
    """
    t_start = time.time()
    h, w = image_bgr.shape[:2]
    total_pixels = h * w

    model = _load_model(weight_path)
    model_used = _model_path_loaded or "unknown"

    if model is None:
        # Return empty result with error
        return InferenceResult(
            has_crack=False,
            overall_confidence=0.0,
            damage_categories=[],
            damage_category_scores={},
            bounding_boxes=[],
            mask_array=None,
            overlay_array=None,
            crack_pixel_count=0,
            total_pixel_count=total_pixels,
            crack_coverage_ratio=0.0,
            inference_time_ms=0.0,
            model_used=model_used,
            error="Model could not be loaded. Install ultralytics: pip install ultralytics",
        )

    try:
        results = model.predict(
            source=image_bgr,
            conf=conf_threshold,
            iou=iou_threshold,
            imgsz=image_size,
            verbose=False,
            stream=False,
        )

        result = results[0]  # Single image

        boxes_data: List[Dict] = []
        combined_mask = np.zeros((h, w), dtype=np.uint8)
        max_confidence = 0.0
        detected_classes: Dict[int, float] = {}

        # --- Extract bounding boxes ---
        if result.boxes is not None and len(result.boxes) > 0:
            for box in result.boxes:
                cls_id = int(box.cls.item())
                conf = float(box.conf.item())
                xyxy = box.xyxy[0].tolist()
                category = YOLO_CLASS_MAP.get(cls_id, f"class_{cls_id}")

                boxes_data.append({
                    "x1": round(xyxy[0], 2),
                    "y1": round(xyxy[1], 2),
                    "x2": round(xyxy[2], 2),
                    "y2": round(xyxy[3], 2),
                    "confidence": round(conf, 4),
                    "category": category,
                    "class_id": cls_id,
                })

                if conf > max_confidence:
                    max_confidence = conf
                if cls_id not in detected_classes or conf > detected_classes[cls_id]:
                    detected_classes[cls_id] = conf

        # --- Extract segmentation masks ---
        if result.masks is not None and len(result.masks) > 0:
            for mask_obj in result.masks:
                # mask_obj.data is (1, H_m, W_m) normalized to 0-1
                mask_data = mask_obj.data.cpu().numpy()
                if mask_data.ndim == 3:
                    mask_data = mask_data[0]
                # Resize mask to original image size
                mask_resized = cv2.resize(
                    mask_data, (w, h), interpolation=cv2.INTER_LINEAR
                )
                binary = (mask_resized > 0.5).astype(np.uint8) * 255
                combined_mask = cv2.bitwise_or(combined_mask, binary)

        crack_pixels = int(np.sum(combined_mask > 0))
        coverage_ratio = crack_pixels / total_pixels if total_pixels > 0 else 0.0

        # --- Build damage categories ---
        # Primary: detected YOLO classes
        damage_categories = [YOLO_CLASS_MAP.get(cid, f"class_{cid}") for cid in detected_classes]
        damage_category_scores = {
            YOLO_CLASS_MAP.get(cid, f"class_{cid}"): round(conf, 4)
            for cid, conf in detected_classes.items()
        }

        # Secondary: heuristic classification based on pixel analysis
        heuristic_cats = _heuristic_damage_classification(image_bgr, combined_mask, coverage_ratio)
        for cat, score in heuristic_cats.items():
            if cat not in damage_category_scores:
                damage_category_scores[cat] = score
                damage_categories.append(cat)

        has_crack = len(boxes_data) > 0 or crack_pixels > 0
        overall_conf = max_confidence if max_confidence > 0 else 0.0

        # --- Build overlay image ---
        overlay = _draw_overlay(image_bgr, combined_mask, boxes_data)

        t_end = time.time()
        inference_ms = round((t_end - t_start) * 1000, 2)

        return InferenceResult(
            has_crack=has_crack,
            overall_confidence=round(overall_conf, 4),
            damage_categories=damage_categories,
            damage_category_scores=damage_category_scores,
            bounding_boxes=boxes_data,
            mask_array=combined_mask,
            overlay_array=overlay,
            crack_pixel_count=crack_pixels,
            total_pixel_count=total_pixels,
            crack_coverage_ratio=round(coverage_ratio, 6),
            inference_time_ms=inference_ms,
            model_used=model_used,
            error=None,
        )

    except Exception as e:
        logger.exception(f"Inference failed: {e}")
        t_end = time.time()
        return InferenceResult(
            has_crack=False,
            overall_confidence=0.0,
            damage_categories=[],
            damage_category_scores={},
            bounding_boxes=[],
            mask_array=None,
            overlay_array=None,
            crack_pixel_count=0,
            total_pixel_count=total_pixels,
            crack_coverage_ratio=0.0,
            inference_time_ms=round((t_end - t_start) * 1000, 2),
            model_used=model_used,
            error=str(e),
        )


# ---------------------------------------------------------------------------
# Heuristic secondary classification (image-analysis based)
# ---------------------------------------------------------------------------
def _heuristic_damage_classification(
    image_bgr: np.ndarray,
    mask: np.ndarray,
    coverage_ratio: float,
) -> Dict[str, float]:
    """
    Heuristic post-classification based on color and texture analysis.
    Only activated when cracks are detected and coverage ratio exceeds threshold.
    Returns supplemental damage category scores (0.0–1.0).
    """
    categories: Dict[str, float] = {}

    if coverage_ratio < 0.001 or mask is None or not np.any(mask):
        return categories

    try:
        hsv = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2HSV)

        # Rust/corrosion: reddish-orange hue regions
        rust_mask1 = cv2.inRange(hsv, np.array([0, 50, 50]), np.array([15, 255, 255]))
        rust_mask2 = cv2.inRange(hsv, np.array([165, 50, 50]), np.array([180, 255, 255]))
        rust_ratio = (np.sum(rust_mask1 > 0) + np.sum(rust_mask2 > 0)) / image_bgr.shape[0] / image_bgr.shape[1]
        if rust_ratio > 0.02:
            categories["surface_corrosion"] = round(min(rust_ratio * 10, 0.85), 3)

        # Water staining: dark bluish-grey areas
        water_mask = cv2.inRange(hsv, np.array([90, 10, 30]), np.array([130, 60, 150]))
        water_ratio = np.sum(water_mask > 0) / (image_bgr.shape[0] * image_bgr.shape[1])
        if water_ratio > 0.03:
            categories["water_leakage"] = round(min(water_ratio * 8, 0.75), 3)

        # Spalling: large irregular bright patches with high local variance
        gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY)
        local_var = cv2.Laplacian(gray, cv2.CV_64F).var()
        if local_var > 500 and coverage_ratio > 0.05:
            categories["concrete_spalling"] = round(min(coverage_ratio * 5, 0.80), 3)

    except Exception:
        pass

    return categories


# ---------------------------------------------------------------------------
# Overlay drawing
# ---------------------------------------------------------------------------
def _draw_overlay(
    image_bgr: np.ndarray,
    mask: np.ndarray,
    boxes: List[Dict],
    mask_color: Tuple[int, int, int] = (0, 0, 255),   # Red in BGR
    box_color: Tuple[int, int, int] = (0, 255, 0),     # Green in BGR
    alpha: float = 0.4,
) -> np.ndarray:
    """Draw segmentation mask overlay and bounding boxes on a copy of the image."""
    overlay = image_bgr.copy()
    result = image_bgr.copy()

    # Draw mask overlay
    if mask is not None and np.any(mask):
        mask_colored = np.zeros_like(image_bgr)
        mask_colored[mask > 0] = mask_color
        overlay = cv2.addWeighted(result, 1 - alpha, mask_colored, alpha, 0)
        result = overlay

    # Draw bounding boxes
    for box in boxes:
        x1, y1, x2, y2 = int(box["x1"]), int(box["y1"]), int(box["x2"]), int(box["y2"])
        conf = box["confidence"]
        cat = box.get("category", "crack")
        cv2.rectangle(result, (x1, y1), (x2, y2), box_color, 2)
        label = f"{cat} {conf:.2f}"
        (lw, lh), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 1)
        cv2.rectangle(result, (x1, y1 - lh - 6), (x1 + lw + 2, y1), box_color, -1)
        cv2.putText(
            result, label, (x1 + 1, y1 - 3),
            cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 0), 1, cv2.LINE_AA
        )

    return result
