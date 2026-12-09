"""
InfraScan Explainability & Overlay Generation Engine
Segmentation Masks, Grad-CAM Style Jet Heatmaps, HUD Overlays & Bounding Boxes
"""

import os
from typing import Dict, Any, List
import cv2
import numpy as np


class ExplainabilityEngine:
    """
    Generates explainable visual inspection artifacts:
    1. Binary & Colored Segmentation Masks
    2. Grad-CAM Style Jet Attention Heatmaps
    3. Structural HUD Overlay with Bounding Boxes, Skeleton Tracks & Engineering Tags
    """

    @staticmethod
    def create_colored_mask(binary_mask: np.ndarray, color_bgr: tuple = (212, 182, 6)) -> np.ndarray:
        """
        Creates a high-contrast segmentation mask overlay image with cyan/neon foreground.
        """
        h, w = binary_mask.shape[:2]
        colored_mask = np.zeros((h, w, 3), dtype=np.uint8)
        colored_mask[binary_mask > 0] = color_bgr
        return colored_mask

    @staticmethod
    def create_heatmap(original_bgr: np.ndarray, binary_mask: np.ndarray) -> np.ndarray:
        """
        Generates a Grad-CAM style attention heatmap by computing Gaussian-diffused
        crack density and applying OpenCV Jet colormap blended with the original surface.
        """
        h, w = original_bgr.shape[:2]
        if cv2.countNonZero(binary_mask) == 0:
            # Cold uniform heatmap if no damage
            cold_map = np.zeros((h, w, 3), dtype=np.uint8)
            cold_map[:, :] = (80, 40, 20)
            return cv2.addWeighted(original_bgr, 0.7, cold_map, 0.3, 0)

        # Distance transform to measure proximity to crack
        dist = cv2.distanceTransform(binary_mask, cv2.DIST_L2, 5)
        cv2.normalize(dist, dist, 0, 255, cv2.NORM_MINMAX)
        dist_uint8 = np.uint8(dist)

        # Expand heat around crack using large Gaussian blur
        ksize = max(15, (min(h, w) // 25) | 1)
        heat_density = cv2.GaussianBlur(binary_mask.astype(np.float32), (ksize, ksize), 0)
        cv2.normalize(heat_density, heat_density, 0, 255, cv2.NORM_MINMAX)
        heat_density_uint8 = np.uint8(heat_density)

        # Apply Jet colormap (Red = high damage concentration, Blue = undamaged concrete)
        color_heatmap = cv2.applyColorMap(heat_density_uint8, cv2.COLORMAP_JET)

        # Blend with original image
        blended = cv2.addWeighted(original_bgr, 0.55, color_heatmap, 0.45, 0)
        return blended

    @staticmethod
    def create_hud_overlay(
        original_bgr: np.ndarray,
        binary_mask: np.ndarray,
        skeleton_mask: np.ndarray,
        bounding_boxes: List[Dict[str, Any]],
        finding_info: Dict[str, Any]
    ) -> np.ndarray:
        """
        Renders professional civil engineering HUD with bounding boxes,
        skeleton centerline, and defect callout banners.
        """
        overlay = original_bgr.copy()
        h, w = overlay.shape[:2]

        # 1. Overlay translucent mask on crack pixels (Cyan: B=255, G=200, R=0)
        crack_mask = binary_mask > 0
        overlay[crack_mask] = cv2.addWeighted(
            overlay[crack_mask], 0.35, np.full_like(overlay[crack_mask], (235, 180, 0)), 0.65, 0
        )

        # 2. Draw skeleton centerline in bright neon magenta/red (B=0, G=0, R=255)
        skel_pts = skeleton_mask > 0
        overlay[skel_pts] = (0, 0, 255)

        # 3. Draw Bounding Boxes with labels
        severity = finding_info.get("severity", "Medium")
        color_box = (0, 0, 230) if severity in ["High", "Critical"] else (0, 165, 255)

        for box in bounding_boxes:
            bx, by, bw, bh = box["x"], box["y"], box["width"], box["height"]
            conf = int(box.get("confidence", 0.9) * 100)
            label = f"CRACK {conf}% [{severity}]"

            # Draw dashed/solid rectangle
            cv2.rectangle(overlay, (bx, by), (bx + bw, by + bh), color_box, 2)

            # Draw label banner
            (tw, th), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.45, 1)
            cv2.rectangle(overlay, (bx, max(0, by - th - 8)), (bx + tw + 10, by), color_box, -1)
            cv2.putText(
                overlay, label, (bx + 5, by - 4),
                cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255, 255, 255), 1, cv2.LINE_AA
            )

        # 4. Draw HUD Header banner with engineering metadata
        header_h = 32
        cv2.rectangle(overlay, (0, 0), (w, header_h), (20, 24, 33), -1)
        hud_text = (
            f"INFRASCAN AI | SEVERITY: {severity.upper()} | "
            f"MAX WIDTH: {finding_info.get('max_crack_width_px', 0)}px | "
            f"LENGTH: {finding_info.get('crack_length_px', 0)}px | "
            f"DENSITY: {finding_info.get('crack_density_pct', 0)}%"
        )
        cv2.putText(
            overlay, hud_text, (12, 21),
            cv2.FONT_HERSHEY_SIMPLEX, 0.42, (0, 220, 255), 1, cv2.LINE_AA
        )

        return overlay

    @classmethod
    def generate_all_artifacts(
        cls,
        base_dir: str,
        image_stem: str,
        original_bgr: np.ndarray,
        enhanced_bgr: np.ndarray,
        binary_mask: np.ndarray,
        skeleton_mask: np.ndarray,
        bounding_boxes: List[Dict[str, Any]],
        finding_info: Dict[str, Any]
    ) -> Dict[str, str]:
        """
        Generates and saves all 4 inspection visual layers to disk.
        Returns relative and absolute URL/paths.
        """
        os.makedirs(base_dir, exist_ok=True)

        # Paths
        preprocessed_filename = f"{image_stem}_preprocessed.jpg"
        mask_filename = f"{image_stem}_mask.png"
        heatmap_filename = f"{image_stem}_heatmap.jpg"
        overlay_filename = f"{image_stem}_overlay.jpg"

        preprocessed_path = os.path.join(base_dir, preprocessed_filename)
        mask_path = os.path.join(base_dir, mask_filename)
        heatmap_path = os.path.join(base_dir, heatmap_filename)
        overlay_path = os.path.join(base_dir, overlay_filename)

        # 1. Save Preprocessed image
        cv2.imwrite(preprocessed_path, enhanced_bgr)

        # 2. Save Colored Mask
        colored_mask = cls.create_colored_mask(binary_mask)
        cv2.imwrite(mask_path, colored_mask)

        # 3. Save Heatmap
        heatmap = cls.create_heatmap(original_bgr, binary_mask)
        cv2.imwrite(heatmap_path, heatmap)

        # 4. Save HUD Overlay
        overlay = cls.create_hud_overlay(
            original_bgr, binary_mask, skeleton_mask, bounding_boxes, finding_info
        )
        cv2.imwrite(overlay_path, overlay)

        return {
            "preprocessed_path": preprocessed_path,
            "mask_path": mask_path,
            "heatmap_path": heatmap_path,
            "overlay_path": overlay_path,
            "preprocessed_filename": preprocessed_filename,
            "mask_filename": mask_filename,
            "heatmap_filename": heatmap_filename,
            "overlay_filename": overlay_filename
        }
