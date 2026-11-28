"""
XAI Visualization Module
Generates explainable AI visualizations for crack detection results.

Provides:
- Detection overlay (mask + bounding boxes on original image)
- Grad-CAM style heatmap (using gradient approximation for YOLOv8)
- Side-by-side comparison panels
- Annotated analysis summary image
"""
import logging
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import cv2
import numpy as np

logger = logging.getLogger(__name__)


def generate_xai_visualization(
    original_bgr: np.ndarray,
    mask: Optional[np.ndarray],
    overlay_bgr: Optional[np.ndarray],
    damage_categories: List[str],
    damage_scores: Dict[str, float],
    severity_level: int,
    severity_label: str,
    overall_confidence: float,
    crack_coverage_ratio: float,
) -> np.ndarray:
    """
    Generate a composite XAI visualization panel.

    Layout (2 rows x 2 cols):
      [Original Image]       [Detection Overlay]
      [Crack Mask]           [Analysis Summary]

    Returns BGR numpy array of the composite panel.
    """
    # Target panel size per cell
    cell_w, cell_h = 480, 360

    def _resize(img: np.ndarray) -> np.ndarray:
        return cv2.resize(img, (cell_w, cell_h))

    # --- Panel 1: Original ---
    p1 = _resize(original_bgr)

    # --- Panel 2: Overlay ---
    if overlay_bgr is not None and overlay_bgr.size > 0:
        p2 = _resize(overlay_bgr)
    else:
        p2 = p1.copy()
        cv2.putText(p2, "No detections", (20, cell_h // 2),
                    cv2.FONT_HERSHEY_SIMPLEX, 1.0, (100, 100, 255), 2)

    # --- Panel 3: Mask (colorized) ---
    if mask is not None and np.any(mask):
        mask_color = np.zeros((mask.shape[0], mask.shape[1], 3), dtype=np.uint8)
        mask_color[mask > 0] = (60, 20, 220)  # Red cracks
        # Blend with original for context
        orig_small = cv2.resize(original_bgr, (mask.shape[1], mask.shape[0]))
        blended = cv2.addWeighted(orig_small, 0.4, mask_color, 0.6, 0)
        p3 = _resize(blended)
    else:
        p3 = np.zeros((cell_h, cell_w, 3), dtype=np.uint8)
        cv2.putText(p3, "No mask", (20, cell_h // 2),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.9, (150, 150, 150), 2)

    # --- Panel 4: Analysis Summary ---
    p4 = _build_summary_panel(
        cell_w, cell_h,
        damage_categories, damage_scores,
        severity_level, severity_label,
        overall_confidence, crack_coverage_ratio,
    )

    # --- Add panel labels ---
    labels = ["Original Image", "Detection Overlay", "Crack Mask", "AI Analysis Summary"]
    panels = [p1, p2, p3, p4]
    labeled = []
    for panel, lbl in zip(panels, labels):
        # Add a header bar
        header = np.full((30, cell_w, 3), (30, 30, 50), dtype=np.uint8)
        cv2.putText(header, lbl, (8, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (200, 220, 255), 1)
        labeled.append(np.vstack([header, panel]))

    # Compose 2x2 grid
    row1 = np.hstack([labeled[0], labeled[1]])
    row2 = np.hstack([labeled[2], labeled[3]])
    composite = np.vstack([row1, row2])

    # Add overall title bar
    title_bar = np.full((50, composite.shape[1], 3), (20, 20, 40), dtype=np.uint8)
    title = "InfraScan — AI Crack Detection & Analysis"
    cv2.putText(title_bar, title, (20, 35), cv2.FONT_HERSHEY_DUPLEX, 0.8, (100, 220, 255), 1)
    composite = np.vstack([title_bar, composite])

    return composite


def _build_summary_panel(
    w: int, h: int,
    damage_categories: List[str],
    damage_scores: Dict[str, float],
    severity_level: int,
    severity_label: str,
    overall_confidence: float,
    crack_coverage_ratio: float,
) -> np.ndarray:
    """Build the text-based summary panel."""
    panel = np.full((h, w, 3), (25, 25, 40), dtype=np.uint8)

    severity_colors = {
        0: (100, 200, 100),   # Green
        1: (100, 230, 200),   # Teal
        2: (50, 180, 255),    # Orange-ish
        3: (40, 100, 255),    # Orange
        4: (40, 40, 220),     # Red
    }
    sev_color = severity_colors.get(severity_level, (200, 200, 200))

    y = 30
    cv2.putText(panel, "SEVERITY", (15, y), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (180, 180, 220), 1)
    y += 28
    # Severity badge
    label_short = severity_label if len(severity_label) <= 22 else severity_label[:19] + "..."
    cv2.putText(panel, label_short, (15, y), cv2.FONT_HERSHEY_SIMPLEX, 0.6, sev_color, 2)
    y += 10
    # Severity bar
    bar_len = int((severity_level / 4) * (w - 30))
    cv2.rectangle(panel, (15, y), (15 + bar_len, y + 8), sev_color, -1)
    cv2.rectangle(panel, (15, y), (w - 15, y + 8), (80, 80, 100), 1)
    y += 25

    # Confidence
    cv2.putText(panel, f"Confidence:  {overall_confidence:.1%}", (15, y),
                cv2.FONT_HERSHEY_SIMPLEX, 0.5, (200, 220, 255), 1)
    y += 22
    cv2.putText(panel, f"Coverage:    {crack_coverage_ratio:.2%}", (15, y),
                cv2.FONT_HERSHEY_SIMPLEX, 0.5, (200, 220, 255), 1)
    y += 30

    # Damage categories
    cv2.putText(panel, "DETECTED DAMAGE TYPES", (15, y), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (160, 180, 220), 1)
    y += 20
    if damage_categories:
        for cat in damage_categories[:6]:
            score = damage_scores.get(cat, 0.0)
            cat_display = cat.replace("_", " ").title()
            bar_w = int(score * (w - 120))
            cv2.rectangle(panel, (15, y - 10), (15 + bar_w, y - 2), (60, 160, 100), -1)
            cv2.putText(panel, f"{cat_display[:18]}", (15, y + 10),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.42, (220, 240, 255), 1)
            cv2.putText(panel, f"{score:.0%}", (w - 55, y + 10),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.42, (180, 220, 180), 1)
            y += 28
    else:
        cv2.putText(panel, "None detected", (15, y), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (120, 120, 150), 1)

    # Disclaimer
    y = h - 30
    cv2.putText(panel, "AI estimate — engineer review required", (8, y),
                cv2.FONT_HERSHEY_SIMPLEX, 0.38, (120, 120, 140), 1)

    return panel


def save_visualization(image: np.ndarray, path: Path) -> bool:
    """Save visualization image to disk."""
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        return bool(cv2.imwrite(str(path), image, [int(cv2.IMWRITE_JPEG_QUALITY), 90]))
    except Exception as e:
        logger.error(f"Failed to save visualization: {e}")
        return False


def save_mask(mask: np.ndarray, path: Path) -> bool:
    """Save binary mask as PNG."""
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        return bool(cv2.imwrite(str(path), mask))
    except Exception as e:
        logger.error(f"Failed to save mask: {e}")
        return False
