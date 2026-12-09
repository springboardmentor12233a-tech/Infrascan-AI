"""
InfraScan Multi-Class Surface Defect Detection Engine
Automated Detection, Localization & Segmentation for:
1. Cracks (Top-Hat morphological skeletonization)
2. Concrete Spalling (Chipped surface depressions & exposed aggregate)
3. Surface Corrosion / Rust (HSV & LAB color-space iron oxide clustering)
4. Potholes & Cavities (Depression contour & shadow edge analysis)
"""

import cv2
import numpy as np
from typing import Dict, Any, List, Tuple


class MultiClassDefectEngine:
    """
    Multi-class computer vision engine for civil infrastructure defect detection.
    Processes RGB images and returns localized findings across all supported defect categories.
    """

    @staticmethod
    def detect_corrosion(image_bgr: np.ndarray) -> Tuple[np.ndarray, List[Dict[str, Any]]]:
        """
        Detects surface corrosion and iron oxide rust staining on concrete and steel infrastructure.
        Uses combined HSV and LAB color space thresholding and spatial morphology.
        """
        h, w = image_bgr.shape[:2]
        total_pixels = h * w

        # Convert to HSV and LAB
        hsv = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2HSV)
        lab = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2LAB)

        # Rust color profile:
        # HSV: Hue in warm rust/brown/orange range (H: 8-28, S: 45-240, V: 40-210)
        lower_rust_hsv = np.array([8, 45, 40], dtype=np.uint8)
        upper_rust_hsv = np.array([28, 255, 215], dtype=np.uint8)
        rust_mask_hsv = cv2.inRange(hsv, lower_rust_hsv, upper_rust_hsv)

        # LAB: Concrete is usually neutral gray (a~128, b~128). Rust has higher a* (red) and b* (yellow)
        l, a, b = cv2.split(lab)
        rust_mask_lab = cv2.inRange(lab, np.array([30, 134, 134]), np.array([220, 180, 195]))

        # Combined mask with morphological cleanup
        combined_mask = cv2.bitwise_and(rust_mask_hsv, rust_mask_lab)
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
        cleaned_mask = cv2.morphologyEx(combined_mask, cv2.MORPH_OPEN, kernel, iterations=1)
        cleaned_mask = cv2.morphologyEx(cleaned_mask, cv2.MORPH_CLOSE, kernel, iterations=2)

        contours, _ = cv2.findContours(cleaned_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        findings = []
        final_mask = np.zeros((h, w), dtype=np.uint8)

        for cnt in contours:
            area = cv2.contourArea(cnt)
            # Filter noise patches smaller than 120 pixels or larger than 70% of image
            if 120 <= area <= 0.70 * total_pixels:
                x, y, cw, ch = cv2.boundingRect(cnt)
                cv2.drawContours(final_mask, [cnt], -1, 255, thickness=cv2.FILLED)
                confidence = round(min(0.94, 0.72 + (area / total_pixels) * 5), 3)
                findings.append({
                    "category": "Corrosion",
                    "confidence": float(confidence),
                    "box": {"x": int(x), "y": int(y), "width": int(cw), "height": int(ch)},
                    "area_px": int(area),
                    "color_hex": "#f59e0b"  # Amber/Rust
                })

        return final_mask, findings

    @staticmethod
    def detect_spalling(image_bgr: np.ndarray, gray: np.ndarray) -> Tuple[np.ndarray, List[Dict[str, Any]]]:
        """
        Detects concrete spalling (loss of surface layer, chipped edges, exposed aggregate).
        Uses local standard deviation / texture variance and shadow crater segmentation.
        """
        h, w = gray.shape
        total_pixels = h * w

        # Texture analysis: calculate local standard deviation
        # Spalling has distinct high-frequency texture roughness from jagged fractured concrete
        blur = cv2.GaussianBlur(gray, (7, 7), 0)
        grad_x = cv2.Sobel(blur, cv2.CV_32F, 1, 0, ksize=3)
        grad_y = cv2.Sobel(blur, cv2.CV_32F, 0, 1, ksize=3)
        magnitude = cv2.magnitude(grad_x, grad_y)
        norm_magnitude = cv2.normalize(magnitude, None, 0, 255, cv2.NORM_MINMAX).astype(np.uint8)

        # Detect depth depression (shadow gradient + texture clustering)
        _, rough_texture = cv2.threshold(norm_magnitude, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        dark_pockets = cv2.adaptiveThreshold(
            gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY_INV, 25, 4
        )

        spall_candidate = cv2.bitwise_and(rough_texture, dark_pockets)
        kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (7, 7))
        spall_candidate = cv2.morphologyEx(spall_candidate, cv2.MORPH_CLOSE, kernel, iterations=2)
        spall_candidate = cv2.morphologyEx(spall_candidate, cv2.MORPH_OPEN, kernel, iterations=1)

        contours, _ = cv2.findContours(spall_candidate, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        findings = []
        final_mask = np.zeros((h, w), dtype=np.uint8)

        for cnt in contours:
            area = cv2.contourArea(cnt)
            if 300 <= area <= 0.40 * total_pixels:
                perimeter = cv2.arcLength(cnt, True)
                if perimeter > 0:
                    hull = cv2.convexHull(cnt)
                    hull_area = cv2.contourArea(hull)
                    solidity = area / (hull_area + 1e-5)
                    # Spalling exhibits irregular ragged edges (low to moderate solidity)
                    if 0.35 <= solidity <= 0.88:
                        x, y, cw, ch = cv2.boundingRect(cnt)
                        cv2.drawContours(final_mask, [cnt], -1, 255, thickness=cv2.FILLED)
                        confidence = round(min(0.91, 0.74 + (1.0 - solidity) * 0.25), 3)
                        findings.append({
                            "category": "Concrete Spalling",
                            "confidence": float(confidence),
                            "box": {"x": int(x), "y": int(y), "width": int(cw), "height": int(ch)},
                            "area_px": int(area),
                            "color_hex": "#ff5722"  # Deep Orange
                        })

        return final_mask, findings

    @staticmethod
    def detect_potholes(gray: np.ndarray, asset_type: str = "") -> Tuple[np.ndarray, List[Dict[str, Any]]]:
        """
        Detects potholes on roads, bridge decks, and concrete pavements.
        Detects dark, roughly elliptical cavity depressions with peripheral gradient boundaries.
        """
        h, w = gray.shape
        total_pixels = h * w

        # Potholes are prominent on roads, pavements, and bridge decks
        is_pavement = any(term in asset_type.lower() for term in ["road", "pavement", "deck", "bridge", "asphalt", "sidewalk"])
        min_area = 400 if is_pavement else 800

        # Morphological black-hat to highlight deep depressions
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (31, 31))
        blackhat = cv2.morphologyEx(gray, cv2.MORPH_BLACKHAT, kernel)

        _, thresh = cv2.threshold(blackhat, 35, 255, cv2.THRESH_BINARY)
        thresh = cv2.morphologyEx(thresh, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))

        contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        findings = []
        final_mask = np.zeros((h, w), dtype=np.uint8)

        for cnt in contours:
            area = cv2.contourArea(cnt)
            if min_area <= area <= 0.45 * total_pixels:
                perimeter = cv2.arcLength(cnt, True)
                if perimeter > 0:
                    circularity = 4 * np.pi * area / (perimeter * perimeter)
                    # Potholes have circular/oval cavity geometry (circularity 0.45 - 0.95)
                    if 0.40 <= circularity <= 0.95:
                        x, y, cw, ch = cv2.boundingRect(cnt)
                        aspect_ratio = float(cw) / max(1, ch)
                        if 0.5 <= aspect_ratio <= 2.2:
                            cv2.drawContours(final_mask, [cnt], -1, 255, thickness=cv2.FILLED)
                            confidence = round(min(0.92, 0.73 + circularity * 0.18), 3)
                            findings.append({
                                "category": "Pothole",
                                "confidence": float(confidence),
                                "box": {"x": int(x), "y": int(y), "width": int(cw), "height": int(ch)},
                                "area_px": int(area),
                                "color_hex": "#a855f7"  # Purple
                            })

        return final_mask, findings

    @classmethod
    def analyze_all_defects(
        cls,
        image_bgr: np.ndarray,
        enhanced_gray: np.ndarray,
        asset_type: str = "General Concrete"
    ) -> Dict[str, Any]:
        """
        Executes unified multi-class defect analysis across Cracks, Spalling, Corrosion, and Potholes.
        Returns aggregated findings list, composite multi-class mask, and dominant defect summary.
        """
        from ai.crack_detector import CrackDetector
        from ai.crack_segmentor import CrackSegmentor
        from ai.geometry_engine import GeometryEngine

        h, w = enhanced_gray.shape

        all_findings: List[Dict[str, Any]] = []
        masks_dict: Dict[str, np.ndarray] = {}

        # 1. Crack Detection & Segmentation
        crack_det = CrackDetector().detect(enhanced_gray)
        crack_mask = crack_det["binary_mask"]
        crack_boxes = crack_det["bounding_boxes"]

        if crack_det["has_damage"]:
            for box in crack_boxes:
                all_findings.append({
                    "category": "Crack",
                    "confidence": float(crack_det["confidence"]),
                    "box": box,
                    "area_px": int(np.count_nonzero(crack_mask)),
                    "color_hex": "#00e5ff"  # Cyan
                })
        masks_dict["Crack"] = crack_mask

        # 2. Concrete Spalling Detection
        spall_mask, spall_findings = cls.detect_spalling(image_bgr, enhanced_gray)
        all_findings.extend(spall_findings)
        masks_dict["Concrete Spalling"] = spall_mask

        # 3. Corrosion / Rust Detection
        corr_mask, corr_findings = cls.detect_corrosion(image_bgr)
        all_findings.extend(corr_findings)
        masks_dict["Corrosion"] = corr_mask

        # 4. Potholes Detection
        pothole_mask, pothole_findings = cls.detect_potholes(enhanced_gray, asset_type)
        all_findings.extend(pothole_findings)
        masks_dict["Pothole"] = pothole_mask

        # Composite multi-class mask
        composite_mask = np.zeros((h, w), dtype=np.uint8)
        for m in masks_dict.values():
            composite_mask = cv2.bitwise_or(composite_mask, m)

        has_any_damage = len(all_findings) > 0

        # Determine primary defect category
        defect_counts = {}
        for f in all_findings:
            defect_counts[f["category"]] = defect_counts.get(f["category"], 0) + 1

        primary_category = max(defect_counts, key=defect_counts.get) if defect_counts else "No visible damage"
        overall_confidence = max([f["confidence"] for f in all_findings], default=0.96 if not has_any_damage else 0.85)

        return {
            "has_damage": has_any_damage,
            "primary_category": primary_category,
            "overall_confidence": round(overall_confidence, 3),
            "findings_count": len(all_findings),
            "all_findings": all_findings,
            "defect_counts": defect_counts,
            "composite_mask": composite_mask,
            "masks_by_class": masks_dict
        }
