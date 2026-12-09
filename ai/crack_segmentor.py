"""
InfraScan Crack Segmentation & Skeletonization Engine
Morphological Thinning, Medial Axis Extraction & Topological Skeleton Mapping
"""

from typing import Dict, Any, Tuple
import cv2
import numpy as np


class CrackSegmentor:
    """
    Performs pixel-precise segmentation of crack boundaries and computes
    a 1-pixel-wide medial axis skeleton for geometric length and width profiling.
    """

    @staticmethod
    def skeletonize(binary_mask: np.ndarray) -> np.ndarray:
        """
        Morphological skeletonization to reduce binary crack blobs to a 1-pixel-wide medial centerline.
        Uses iterative morphological opening & erosion.
        """
        img = (binary_mask > 0).astype(np.uint8) * 255
        skeleton = np.zeros(img.shape, dtype=np.uint8)
        element = cv2.getStructuringElement(cv2.MORPH_CROSS, (3, 3))

        max_iters = 100
        for _ in range(max_iters):
            eroded = cv2.erode(img, element)
            temp = cv2.dilate(eroded, element)
            temp = cv2.subtract(img, temp)
            skeleton = cv2.bitwise_or(skeleton, temp)
            img = eroded.copy()
            if cv2.countNonZero(img) == 0:
                break

        return skeleton

    @classmethod
    def segment(cls, binary_mask: np.ndarray) -> Dict[str, Any]:
        """
        Refines crack segmentation mask and extracts the topological skeleton,
        endpoints, and branch intersections.
        """
        if binary_mask is None or cv2.countNonZero(binary_mask) == 0:
            zero_layer = np.zeros((100, 100), dtype=np.uint8) if binary_mask is None else np.zeros_like(binary_mask)
            return {
                "refined_mask": zero_layer,
                "skeleton_mask": zero_layer,
                "skeleton_pixel_count": 0,
                "endpoints_count": 0,
                "branch_points_count": 0
            }

        # Smooth edges of segmented region
        kernel_smooth = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
        refined_mask = cv2.morphologyEx(binary_mask, cv2.MORPH_CLOSE, kernel_smooth)

        # Extract 1-pixel centerline skeleton
        skeleton = cls.skeletonize(refined_mask)
        skeleton_pixels = int(cv2.countNonZero(skeleton))

        # Identify endpoints and branch points using neighbor convolution
        # 3x3 kernel counts connected neighbors
        neighbor_kernel = np.array([
            [1, 1, 1],
            [1, 0, 1],
            [1, 1, 1]
        ], dtype=np.uint8)

        skel_binary = (skeleton > 0).astype(np.uint8)
        neighbor_count = cv2.filter2D(skel_binary, cv2.CV_8U, neighbor_kernel) * skel_binary

        # Endpoints have exactly 1 neighbor in the skeleton
        endpoints = np.logical_and(skel_binary == 1, neighbor_count == 1)
        # Branch points have 3 or more neighbors
        branch_points = np.logical_and(skel_binary == 1, neighbor_count >= 3)

        return {
            "refined_mask": refined_mask,
            "skeleton_mask": skeleton,
            "skeleton_pixel_count": skeleton_pixels,
            "endpoints_count": int(np.sum(endpoints)),
            "branch_points_count": int(np.sum(branch_points))
        }
