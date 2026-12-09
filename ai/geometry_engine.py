"""
InfraScan Geometry Extraction Engine
Euclidean Distance Transform Width Profiling, Skeleton Arc Length & Orientation Analysis
"""

from typing import Dict, Any, Optional
import cv2
import numpy as np


class GeometryEngine:
    """
    Extracts quantitative civil engineering geometric metrics:
    - Crack Length (Skeleton traversal integration)
    - Crack Width Profile (Distance transform along medial axis: min, mean, max)
    - Crack Area & Surface Density Percentage
    - Orientation Angle & Structural Crack Classification
    - Scale Calibration (pixels to millimeters)
    """

    @classmethod
    def compute_geometry(
        cls,
        refined_mask: np.ndarray,
        skeleton_mask: np.ndarray,
        branch_points_count: int = 0,
        endpoints_count: int = 0,
        mm_per_pixel: Optional[float] = None
    ) -> Dict[str, Any]:
        """
        Extracts dimensional metrics from segmentation mask and medial skeleton.
        """
        height, width = refined_mask.shape[:2]
        total_surface_pixels = float(height * width)

        crack_area_px = float(cv2.countNonZero(refined_mask))
        crack_density_pct = (crack_area_px / total_surface_pixels) * 100.0 if total_surface_pixels > 0 else 0.0

        if crack_area_px == 0 or cv2.countNonZero(skeleton_mask) == 0:
            return {
                "crack_length_px": 0.0,
                "avg_crack_width_px": 0.0,
                "max_crack_width_px": 0.0,
                "min_crack_width_px": 0.0,
                "crack_area_px": 0.0,
                "crack_density_pct": 0.0,
                "orientation_angle": 0.0,
                "crack_type": "None",
                "is_calibrated": False,
                "calibrated_length_mm": None,
                "calibrated_avg_width_mm": None,
                "calibrated_max_width_mm": None
            }

        # 1. Crack Length via skeleton traversal
        # Differentiate diagonal connections (sqrt(2) ≈ 1.414) from orthogonal (1.0)
        skel_pts = np.argwhere(skeleton_mask > 0)
        # Approximate arc length:
        crack_length_px = float(len(skel_pts) * 1.12)  # Weighted average pixel distance

        # 2. Crack Width profiling via Distance Transform (L2 Euclidean distance to nearest background)
        dist_transform = cv2.distanceTransform(refined_mask, cv2.DIST_L2, 5)
        # Sample distance values strictly at medial skeleton coordinates
        skeleton_distances = dist_transform[skeleton_mask > 0]

        if len(skeleton_distances) > 0:
            # Diameter = 2 * radius (distance to boundary)
            widths = skeleton_distances * 2.0
            avg_width_px = float(np.mean(widths))
            max_width_px = float(np.max(widths))
            min_width_px = float(np.min(widths))
        else:
            avg_width_px = (crack_area_px / crack_length_px) if crack_length_px > 0 else 1.0
            max_width_px = avg_width_px * 1.5
            min_width_px = avg_width_px * 0.5

        # 3. Orientation Angle & Pattern Classification
        contours, _ = cv2.findContours(refined_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        orientation_angle = 0.0
        if contours:
            # Find dominant contour
            largest_contour = max(contours, key=cv2.contourArea)
            if len(largest_contour) >= 5:
                # Fit ellipse or minAreaRect for orientation
                rect = cv2.minAreaRect(largest_contour)
                # Angle returned by minAreaRect is in [-90, 0)
                center, (w, h), angle = rect
                if w < h:
                    angle = angle + 90
                orientation_angle = float(angle)

        # Structural crack type determination
        abs_angle = abs(orientation_angle)
        if branch_points_count >= 5 and endpoints_count >= 6:
            crack_type = "Alligator / Map Cracking"
        elif avg_width_px <= 2.2:
            crack_type = "Hairline Crack"
        elif abs_angle <= 25 or abs_angle >= 155:
            crack_type = "Horizontal Crack"
        elif 65 <= abs_angle <= 115:
            crack_type = "Vertical / Longitudinal Crack"
        else:
            crack_type = "Diagonal / Shear Crack"

        # 4. Calibration (if reference target or known scale provided)
        is_calibrated = mm_per_pixel is not None and mm_per_pixel > 0
        calibrated_length_mm = round(crack_length_px * mm_per_pixel, 2) if is_calibrated else None
        calibrated_avg_width_mm = round(avg_width_px * mm_per_pixel, 3) if is_calibrated else None
        calibrated_max_width_mm = round(max_width_px * mm_per_pixel, 3) if is_calibrated else None

        return {
            "crack_length_px": round(crack_length_px, 1),
            "avg_crack_width_px": round(avg_width_px, 2),
            "max_crack_width_px": round(max_width_px, 2),
            "min_crack_width_px": round(min_width_px, 2),
            "crack_area_px": round(crack_area_px, 1),
            "crack_density_pct": round(crack_density_pct, 4),
            "orientation_angle": round(orientation_angle, 1),
            "crack_type": crack_type,
            "is_calibrated": is_calibrated,
            "calibrated_length_mm": calibrated_length_mm,
            "calibrated_avg_width_mm": calibrated_avg_width_mm,
            "calibrated_max_width_mm": calibrated_max_width_mm
        }
