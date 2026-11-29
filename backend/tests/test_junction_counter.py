"""
Unit tests for skeletonization and Rutovitz crossing number junction detection.
Verifies correct detection on known topological shapes:
- Isolated line: 0 junctions
- T-junction: 1 junction
- Y-junction: 1 junction
- X-intersection: 1 junction
"""

import numpy as np
import cv2
from app.services.segmentation import compute_skeleton_and_junctions


def test_isolated_line_no_junctions():
    mask = np.zeros((100, 100), dtype=np.uint8)
    cv2.line(mask, (10, 50), (90, 50), 255, 3)
    skel, junctions = compute_skeleton_and_junctions(mask)
    assert junctions == 0, f"Expected 0 junctions on isolated line, got {junctions}"


def test_t_junction():
    mask = np.zeros((100, 100), dtype=np.uint8)
    # Horizontal bar
    cv2.line(mask, (20, 50), (80, 50), 255, 3)
    # Vertical stem down from center
    cv2.line(mask, (50, 50), (50, 90), 255, 3)
    skel, junctions = compute_skeleton_and_junctions(mask)
    assert junctions == 1, f"Expected 1 junction on T-shape, got {junctions}"


def test_x_junction():
    mask = np.zeros((100, 100), dtype=np.uint8)
    # Horizontal line
    cv2.line(mask, (20, 50), (80, 50), 255, 3)
    # Vertical line crossing center
    cv2.line(mask, (50, 20), (50, 80), 255, 3)
    skel, junctions = compute_skeleton_and_junctions(mask)
    assert junctions == 1, f"Expected 1 junction on X-shape, got {junctions}"


def test_y_junction():
    mask = np.zeros((100, 100), dtype=np.uint8)
    # Vertical trunk
    cv2.line(mask, (50, 50), (50, 90), 255, 3)
    # Upper left branch
    cv2.line(mask, (50, 50), (20, 20), 255, 3)
    # Upper right branch
    cv2.line(mask, (50, 50), (80, 20), 255, 3)
    skel, junctions = compute_skeleton_and_junctions(mask)
    assert junctions == 1, f"Expected 1 junction on Y-shape, got {junctions}"
