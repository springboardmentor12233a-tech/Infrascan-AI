"""
Crack Geometry Measurement Module
Computes crack geometry from binary segmentation masks using OpenCV and scikit-image.

Provides:
- Crack length (skeleton-based)
- Crack width (average)
- Crack area (pixel count)
- Crack orientation (dominant angle)
- Branching count (skeleton branch points)
- Crack density (area ratio)
- Real-world conversions (only when calibration is provided)
"""
import logging
from dataclasses import dataclass
from typing import Optional, Tuple

import cv2
import numpy as np

logger = logging.getLogger(__name__)


@dataclass
class GeometryResult:
    """Crack geometry measurements from a binary mask."""
    # Pixel measurements (always computed)
    crack_length_px: float
    crack_width_px: float
    crack_area_px: int
    crack_orientation_deg: Optional[float]
    crack_density: float
    branching_count: int
    measurement_method: str

    # Real-world measurements (only when calibration provided)
    calibration_px_per_mm: Optional[float]
    crack_length_mm: Optional[float]
    crack_width_mm: Optional[float]
    crack_area_mm2: Optional[float]

    # Notes / warnings
    measurement_notes: str


def compute_crack_geometry(
    mask: np.ndarray,
    calibration_px_per_mm: Optional[float] = None,
) -> GeometryResult:
    """
    Compute crack geometry measurements from a binary mask.

    Args:
        mask: Binary mask (H x W, uint8, 0=background, >0=crack).
        calibration_px_per_mm: Pixels per millimeter scale factor.
                                None = pixel-only output (no real-world units).

    Returns:
        GeometryResult with all computed measurements.
    """
    if mask is None or mask.size == 0:
        return _empty_result("No mask provided")

    # Ensure binary
    binary = (mask > 0).astype(np.uint8)
    h, w = binary.shape
    total_pixels = h * w

    crack_area_px = int(np.sum(binary))
    if crack_area_px == 0:
        return _empty_result("Empty mask — no crack pixels detected")

    crack_density = crack_area_px / total_pixels
    notes_parts = []

    # --- Skeletonization for length estimation ---
    skeleton, length_px, branching_count = _compute_skeleton_metrics(binary)

    # --- Width estimation: area / length (hydraulic radius approximation) ---
    if length_px > 0:
        width_px = crack_area_px / max(length_px, 1)
    else:
        # Fallback: estimate width from bounding box
        contours, _ = cv2.findContours(binary, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        if contours:
            largest = max(contours, key=cv2.contourArea)
            _, _, cw, ch = cv2.boundingRect(largest)
            width_px = min(cw, ch) * 0.5  # rough average
        else:
            width_px = 0.0
        notes_parts.append("Width estimated from bounding box (skeleton unavailable)")

    # --- Orientation via PCA on crack pixel coordinates ---
    orientation_deg = _compute_orientation(binary)

    # --- Real-world conversions ---
    length_mm = width_mm = area_mm2 = None
    if calibration_px_per_mm is not None and calibration_px_per_mm > 0:
        length_mm = round(length_px / calibration_px_per_mm, 3)
        width_mm = round(width_px / calibration_px_per_mm, 3)
        area_mm2 = round(crack_area_px / (calibration_px_per_mm ** 2), 3)
    else:
        notes_parts.append(
            "Real-world dimensions not available: no calibration scale provided. "
            "Pixel measurements only."
        )

    notes = "; ".join(notes_parts) if notes_parts else "Measurements computed from segmentation mask."

    return GeometryResult(
        crack_length_px=round(length_px, 2),
        crack_width_px=round(width_px, 2),
        crack_area_px=crack_area_px,
        crack_orientation_deg=orientation_deg,
        crack_density=round(crack_density, 6),
        branching_count=branching_count,
        measurement_method="opencv_skeleton",
        calibration_px_per_mm=calibration_px_per_mm,
        crack_length_mm=length_mm,
        crack_width_mm=width_mm,
        crack_area_mm2=area_mm2,
        measurement_notes=notes,
    )


def _compute_skeleton_metrics(binary: np.ndarray) -> Tuple[np.ndarray, float, int]:
    """
    Skeletonize binary mask and compute skeleton length and branch points.
    Uses Zhang-Suen thinning via OpenCV.

    Returns: (skeleton, length_in_pixels, branch_count)
    """
    try:
        # OpenCV thinning (requires opencv-contrib or use morphological approximation)
        try:
            skeleton = cv2.ximgproc.thinning(binary * 255)
        except AttributeError:
            # Fallback: morphological erosion-based skeleton
            skeleton = _morphological_skeleton(binary)

        skel_pixels = int(np.sum(skeleton > 0))

        # Count branch points: pixels with 3+ neighbours in the skeleton
        branching_count = _count_branch_points(skeleton)

        return skeleton, float(skel_pixels), branching_count

    except Exception as e:
        logger.warning(f"Skeleton computation failed: {e}")
        # Fallback: estimate length from contours
        contours, _ = cv2.findContours(binary, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        total_len = sum(cv2.arcLength(c, closed=False) for c in contours)
        return binary, total_len / 2.0, 0


def _morphological_skeleton(binary: np.ndarray) -> np.ndarray:
    """Morphological skeleton via repeated erosion and opening."""
    img = binary.copy()
    skel = np.zeros_like(img)
    kernel = cv2.getStructuringElement(cv2.MORPH_CROSS, (3, 3))

    for _ in range(50):  # max iterations
        eroded = cv2.erode(img, kernel)
        opened = cv2.morphologyEx(eroded, cv2.MORPH_OPEN, kernel)
        temp = cv2.subtract(eroded, opened)
        skel = cv2.bitwise_or(skel, temp)
        img = eroded.copy()
        if cv2.countNonZero(img) == 0:
            break

    return skel


def _count_branch_points(skeleton: np.ndarray) -> int:
    """Count pixels with 3+ skeleton neighbours (branch points)."""
    if not np.any(skeleton):
        return 0

    sk = (skeleton > 0).astype(np.uint8)
    # Convolve with 3x3 to count local neighbours
    kernel = np.ones((3, 3), dtype=np.uint8)
    neighbour_count = cv2.filter2D(sk.astype(np.float32), -1, kernel.astype(np.float32))
    # Branch point: skeleton pixel with 4+ total (self + 3 neighbours)
    branch_mask = (sk > 0) & (neighbour_count >= 4)
    return int(np.sum(branch_mask))


def _compute_orientation(binary: np.ndarray) -> Optional[float]:
    """
    Compute dominant crack orientation using PCA on crack pixel coordinates.
    Returns angle in degrees [0, 180) or None if too few pixels.
    """
    coords = np.column_stack(np.where(binary > 0))  # (N, 2) in (row, col) = (y, x)
    if len(coords) < 10:
        return None

    try:
        coords_f = coords.astype(np.float32)
        mean = np.mean(coords_f, axis=0)
        centered = coords_f - mean
        _, _, vt = np.linalg.svd(centered, full_matrices=False)
        # Principal eigenvector: vt[0] = [dy, dx]
        dy, dx = vt[0]
        angle_rad = np.arctan2(dy, dx)
        angle_deg = np.degrees(angle_rad) % 180  # Normalize to [0, 180)
        return round(float(angle_deg), 2)
    except Exception:
        return None


def _empty_result(note: str) -> GeometryResult:
    return GeometryResult(
        crack_length_px=0.0,
        crack_width_px=0.0,
        crack_area_px=0,
        crack_orientation_deg=None,
        crack_density=0.0,
        branching_count=0,
        measurement_method="opencv_skeleton",
        calibration_px_per_mm=None,
        crack_length_mm=None,
        crack_width_mm=None,
        crack_area_mm2=None,
        measurement_notes=note,
    )
