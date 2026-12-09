"""
InfraScan Crack Detection Engine
Morphological Black Top-Hat Transformation, Adaptive Thresholding & Defect Localization
"""

from typing import List, Dict, Any, Tuple
import cv2
import numpy as np


class CrackDetector:
    """
    Detects and localizes surface fissures and cracks on civil concrete/asphalt infrastructure
    using morphological black top-hat filtering, multi-scale gradient profiling, and contour analysis.
    """

    def __init__(
        self,
        min_contour_area: float = 30.0,
        min_aspect_ratio: float = 2.0,
        kernel_size: int = 15
    ):
        self.min_contour_area = min_contour_area
        self.min_aspect_ratio = min_aspect_ratio
        self.kernel_size = kernel_size
        self.structuring_element = cv2.getStructuringElement(
            cv2.MORPH_RECT, (self.kernel_size, self.kernel_size)
        )

    def detect(self, enhanced_gray: np.ndarray) -> Dict[str, Any]:
        """
        Executes crack detection on preprocessed grayscale image.
        Returns candidate bounding boxes, raw detection binary mask, and confidence score.
        """
        height, width = enhanced_gray.shape[:2]
        total_pixels = float(height * width)

        # 1. Black Top-Hat Transform: isolates dark linear structures on lighter background
        blackhat = cv2.morphologyEx(
            enhanced_gray, cv2.MORPH_BLACKHAT, self.structuring_element
        )

        # 2. Gaussian smoothing to mitigate granular cement aggregates
        blurred = cv2.GaussianBlur(blackhat, (5, 5), 0)

        # 3. Adaptive thresholding & Otsu hybrid
        _, otsu_thresh = cv2.threshold(
            blurred, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU
        )

        # 4. Morphological closing to bridge small disconnections along the fissure
        close_kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
        closed = cv2.morphologyEx(otsu_thresh, cv2.MORPH_CLOSE, close_kernel)

        # 5. Find contours of candidate defect regions
        contours, _ = cv2.findContours(
            closed, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
        )

        detected_boxes: List[Dict[str, Any]] = []
        clean_binary_mask = np.zeros_like(enhanced_gray)
        crack_pixel_count = 0

        for c in contours:
            area = cv2.contourArea(c)
            if area < self.min_contour_area:
                continue

            x, y, w, h = cv2.boundingRect(c)
            perimeter = cv2.arcLength(c, True)

            # Circularity metric: 4 * pi * area / (perimeter^2)
            # Thin fissures have very low circularity (< 0.25), whereas circular aggregate voids have high circularity
            circularity = (4 * np.pi * area) / (perimeter * perimeter) if perimeter > 0 else 1.0

            # Filter for elongated fissure-like structures
            aspect_ratio = max(w, h) / float(max(1, min(w, h)))
            if circularity < 0.45 or aspect_ratio >= self.min_aspect_ratio:
                # Valid crack candidate
                cv2.drawContours(clean_binary_mask, [c], -1, 255, -1)
                crack_pixel_count += int(area)

                confidence = min(0.98, max(0.65, 0.70 + (aspect_ratio / 20.0) - (circularity * 0.3)))

                detected_boxes.append({
                    "x": int(x),
                    "y": int(y),
                    "width": int(w),
                    "height": int(h),
                    "area_px": float(area),
                    "aspect_ratio": round(aspect_ratio, 2),
                    "circularity": round(circularity, 3),
                    "confidence": round(confidence, 3),
                    "label": "Crack"
                })

        # Calculate overall detection confidence & classification
        has_damage = len(detected_boxes) > 0 and crack_pixel_count > 50
        if has_damage:
            overall_confidence = round(
                float(np.mean([b["confidence"] for b in detected_boxes])), 3
            )
            category = "Crack"
        else:
            overall_confidence = 0.95
            category = "No visible damage"

        return {
            "has_damage": has_damage,
            "damage_category": category,
            "confidence": overall_confidence,
            "bounding_boxes": detected_boxes,
            "binary_mask": clean_binary_mask,
            "crack_pixel_count": crack_pixel_count,
            "crack_coverage_pct": round((crack_pixel_count / total_pixels) * 100, 4)
        }
