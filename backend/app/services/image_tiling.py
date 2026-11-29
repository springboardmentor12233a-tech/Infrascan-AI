"""
services/image_tiling.py – High-Resolution Image Tiling & Mosaic Merging.

For ultra-high-resolution inspection imagery (e.g. 4K, 12MP-48MP drone surveys),
downsampling directly to 224x224 eradicates micro-cracks (< 0.5mm hairline fractures).

This module:
1. Partitions high-res images into overlapping grid tiles (default 512x512 with 64px overlap).
2. Performs AI crack classification and segmentation on each tile.
3. Merges tile probability/binary masks into full-resolution masks using max projection.
4. Translates tile coordinates of detected defect bounding boxes to full-image coordinates.
5. Applies Non-Maximum Suppression (NMS) to eliminate duplicate detections across overlapping tile seams.
"""

import io
from typing import Any, Dict, List, Optional, Tuple
import cv2
import numpy as np
from PIL import Image

from app.services.inference import classify_damage
from app.services.segmentation import segment_crack


def calculate_iou(boxA: Dict[str, Any], boxB: Dict[str, Any]) -> float:
    """Computes Intersection over Union (IoU) between two bounding boxes."""
    xA = max(boxA["x"], boxB["x"])
    yA = max(boxA["y"], boxB["y"])
    xB = min(boxA["x"] + boxA["width"], boxB["x"] + boxB["width"])
    yB = min(boxA["y"] + boxA["height"], boxB["y"] + boxB["height"])

    interW = max(0, xB - xA)
    interH = max(0, yB - yA)
    interArea = interW * interH

    boxAArea = boxA["width"] * boxA["height"]
    boxBArea = boxB["width"] * boxB["height"]
    unionArea = float(boxAArea + boxBArea - interArea)

    if unionArea <= 0:
        return 0.0
    return interArea / unionArea


def nms_bounding_boxes(boxes: List[Dict[str, Any]], iou_threshold: float = 0.4) -> List[Dict[str, Any]]:
    """Applies Non-Maximum Suppression (NMS) to eliminate redundant seam detections."""
    if not boxes:
        return []

    # Sort boxes by confidence score descending
    sorted_boxes = sorted(boxes, key=lambda b: b.get("confidence", 0.0), reverse=True)
    kept_boxes: List[Dict[str, Any]] = []

    while sorted_boxes:
        best = sorted_boxes.pop(0)
        kept_boxes.append(best)
        remaining = []
        for candidate in sorted_boxes:
            # Check overlap if defect types match (or crack types)
            same_type = candidate.get("type") == best.get("type")
            if same_type and calculate_iou(best, candidate) > iou_threshold:
                continue
            remaining.append(candidate)
        sorted_boxes = remaining

    return kept_boxes


def generate_tiles(
    img_bgr: np.ndarray,
    tile_size: int = 512,
    overlap: int = 64
) -> List[Tuple[np.ndarray, int, int, int, int]]:
    """
    Generates overlapping tiles for an image.
    Returns list of (tile_bgr, x1, y1, x2, y2).
    """
    h, w = img_bgr.shape[:2]
    stride = tile_size - overlap

    tiles: List[Tuple[np.ndarray, int, int, int, int]] = []

    y_indices = list(range(0, max(1, h - tile_size + 1), stride))
    if not y_indices or y_indices[-1] + tile_size < h:
        y_indices.append(max(0, h - tile_size))

    x_indices = list(range(0, max(1, w - tile_size + 1), stride))
    if not x_indices or x_indices[-1] + tile_size < w:
        x_indices.append(max(0, w - tile_size))

    # Remove duplicates if image smaller than stride
    y_indices = sorted(list(set(y_indices)))
    x_indices = sorted(list(set(x_indices)))

    for y1 in y_indices:
        y2 = min(h, y1 + tile_size)
        actual_y1 = max(0, y2 - tile_size)
        for x1 in x_indices:
            x2 = min(w, x1 + tile_size)
            actual_x1 = max(0, x2 - tile_size)

            tile = img_bgr[actual_y1:y2, actual_x1:x2]
            tiles.append((tile, actual_x1, actual_y1, x2, y2))

    return tiles


def process_high_res_tiled_image(
    image_bytes: bytes,
    tile_size: int = 512,
    overlap: int = 64,
    min_dimension: int = 1024
) -> Dict[str, Any]:
    """
    If image max(width, height) >= min_dimension, slices image into overlapping tiles,
    evaluates crack classification and segmentation per tile, and stitches results
    into a unified full-resolution binary mask and bounding box set.

    If below min_dimension, falls back to direct single-pass processing.
    """
    np_arr = np.frombuffer(image_bytes, np.uint8)
    img_bgr = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
    if img_bgr is None:
        raise ValueError("Could not decode image for high-resolution tiling")

    h, w = img_bgr.shape[:2]
    max_dim = max(h, w)

    # If small enough, run single-pass
    if max_dim < min_dimension:
        direct_eval = classify_damage(image_bytes)
        has_crack = direct_eval.get("has_crack", False)
        mask, _ = segment_crack(image_bytes, has_crack=has_crack)
        return {
            "is_tiled": False,
            "num_tiles": 1,
            "has_crack": has_crack,
            "confidence_score": direct_eval.get("confidence_score", 0.0),
            "mask": mask,
            "bounding_boxes": [],
            "tile_stats": []
        }

    # Slice into tiles
    tiles = generate_tiles(img_bgr, tile_size=tile_size, overlap=overlap)
    full_mask = np.zeros((h, w), dtype=np.uint8)
    all_boxes: List[Dict[str, Any]] = []

    highest_confidence = 0.0
    total_crack_tiles = 0
    tile_summaries = []

    for idx, (tile, x1, y1, x2, y2) in enumerate(tiles):
        tile_h, tile_w = tile.shape[:2]
        success, tile_buf = cv2.imencode(".jpg", tile)
        if not success:
            continue
        tile_bytes = tile_buf.tobytes()

        tile_eval = classify_damage(tile_bytes)
        t_has_crack = tile_eval.get("has_crack", False)
        t_conf = float(tile_eval.get("confidence_score") or 0.0)

        if t_conf > highest_confidence:
            highest_confidence = t_conf

        if t_has_crack:
            total_crack_tiles += 1
            t_mask, _ = segment_crack(tile_bytes, has_crack=True)

            # Ensure mask matches tile dimensions
            if t_mask.shape[:2] != (tile_h, tile_w):
                t_mask = cv2.resize(t_mask, (tile_w, tile_h), interpolation=cv2.INTER_NEAREST)

            # Merge into full mask using max
            target_h = y2 - y1
            target_w = x2 - x1
            full_mask[y1:y2, x1:x2] = np.maximum(
                full_mask[y1:y2, x1:x2],
                t_mask[:target_h, :target_w]
            )

            # Find contours in tile to project bounding boxes to global coordinates
            contours, _ = cv2.findContours(t_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            for cnt in contours:
                area = cv2.contourArea(cnt)
                if area > 40:  # Ignore microscopic noise
                    bx, by, bw, bh = cv2.boundingRect(cnt)
                    all_boxes.append({
                        "x": int(x1 + bx),
                        "y": int(y1 + by),
                        "width": int(bw),
                        "height": int(bh),
                        "confidence": round(t_conf, 3),
                        "type": "Crack"
                    })

        tile_summaries.append({
            "tile_index": idx,
            "bounds": [x1, y1, x2, y2],
            "has_crack": t_has_crack,
            "confidence": round(t_conf, 3)
        })

    # Non-maximum suppression across seam boundaries
    merged_boxes = nms_bounding_boxes(all_boxes, iou_threshold=0.35)

    has_crack_overall = total_crack_tiles > 0 or np.sum(full_mask > 0) > 100

    return {
        "is_tiled": True,
        "num_tiles": len(tiles),
        "crack_tiles_count": total_crack_tiles,
        "has_crack": has_crack_overall,
        "confidence_score": round(highest_confidence, 4) if has_crack_overall else round(1.0 - highest_confidence, 4),
        "mask": full_mask,
        "bounding_boxes": merged_boxes,
        "tile_stats": tile_summaries
    }
