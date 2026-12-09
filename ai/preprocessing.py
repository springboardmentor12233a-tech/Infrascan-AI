"""
InfraScan AI Preprocessing & Quality Assessment Engine
Laplacian Blur Detection, Luminance Profiling, CLAHE & Edge-Preserving Denoising
"""

import os
from typing import Dict, Any, Tuple, Optional
import cv2
import numpy as np


class QualityAssessment:
    """
    Evaluates image quality metrics to verify adequacy for civil structural defect detection.
    """
    BLUR_THRESHOLD = 90.0  # Below this Laplacian variance, image is considered blurry
    MIN_LUMINANCE = 40.0   # Below this, image is underexposed
    MAX_LUMINANCE = 220.0  # Above this, image is overexposed
    MIN_CONTRAST = 25.0    # Standard deviation of luminance

    @classmethod
    def evaluate(cls, image_bgr: np.ndarray) -> Dict[str, Any]:
        """
        Calculates sharpness (Laplacian variance), mean luminance, and contrast.
        """
        if image_bgr is None or image_bgr.size == 0:
            raise ValueError("Input image array is empty or None")

        height, width = image_bgr.shape[:2]
        gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY) if len(image_bgr.shape) == 3 else image_bgr

        # 1. Blur assessment via Laplacian variance
        laplacian_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
        is_blurry = bool(laplacian_var < cls.BLUR_THRESHOLD)

        # 2. Luminance & Lighting assessment
        mean_luminance = float(np.mean(gray))
        if mean_luminance < cls.MIN_LUMINANCE:
            lighting_status = "Underexposed"
        elif mean_luminance > cls.MAX_LUMINANCE:
            lighting_status = "Overexposed"
        else:
            lighting_status = "Optimal"

        # 3. Contrast assessment (Standard deviation)
        contrast_score = float(np.std(gray))
        is_low_contrast = bool(contrast_score < cls.MIN_CONTRAST)

        # Overall quality score (0 - 100)
        # Scaled based on sharpness, lighting balance, and resolution
        sharpness_factor = min(1.0, laplacian_var / 300.0)
        lighting_factor = 1.0 - (abs(mean_luminance - 128.0) / 128.0) * 0.5
        contrast_factor = min(1.0, contrast_score / 60.0)
        overall_quality_score = round(float((sharpness_factor * 0.5 + lighting_factor * 0.3 + contrast_factor * 0.2) * 100), 1)

        return {
            "width": width,
            "height": height,
            "aspect_ratio": round(width / float(height), 2) if height > 0 else 1.0,
            "blur_score": round(laplacian_var, 2),
            "is_blurry": is_blurry,
            "brightness_score": round(mean_luminance, 2),
            "lighting_status": lighting_status,
            "contrast_score": round(contrast_score, 2),
            "is_low_contrast": is_low_contrast,
            "overall_quality_score": overall_quality_score,
            "is_acceptable_for_inspection": not is_blurry and lighting_status != "Underexposed"
        }


class ImagePreprocessor:
    """
    Standardizes and enhances civil surface imagery using adaptive histogram equalization
    and edge-preserving bilateral filtering to highlight subtle linear fissures.
    """

    def __init__(self, clahe_clip_limit: float = 2.5, clahe_grid_size: Tuple[int, int] = (8, 8)):
        self.clahe = cv2.createCLAHE(clipLimit=clahe_clip_limit, tileGridSize=clahe_grid_size)

    def load_image(self, source: Any) -> np.ndarray:
        """
        Loads an image from file path, bytes, or returns as-is if already a numpy array.
        """
        if isinstance(source, str):
            if not os.path.exists(source):
                raise FileNotFoundError(f"Image not found at path: {source}")
            img = cv2.imread(source)
            if img is None:
                raise ValueError(f"Failed to decode image from path: {source}")
            return img
        elif isinstance(source, bytes):
            nparr = np.frombuffer(source, np.uint8)
            img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            if img is None:
                raise ValueError("Failed to decode image from raw bytes")
            return img
        elif isinstance(source, np.ndarray):
            return source.copy()
        else:
            raise TypeError(f"Unsupported image source type: {type(source)}")

    def enhance_contrast(self, image_bgr: np.ndarray) -> np.ndarray:
        """
        Applies CLAHE on the Lightness (L) channel in LAB color space to equalize illumination
        gradients across concrete surfaces while preserving true edge gradients.
        """
        lab = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2LAB)
        l, a, b = cv2.split(lab)
        enhanced_l = self.clahe.apply(l)
        enhanced_lab = cv2.merge((enhanced_l, a, b))
        return cv2.cvtColor(enhanced_lab, cv2.COLOR_LAB2BGR)

    def denoise_bilateral(self, image_bgr: np.ndarray) -> np.ndarray:
        """
        Applies bilateral filtering to smooth high-frequency gravel/concrete texture
        without blunting sharp crack boundaries.
        """
        return cv2.bilateralFilter(image_bgr, d=7, sigmaColor=45, sigmaSpace=45)

    def process(self, source: Any) -> Dict[str, Any]:
        """
        Executes full preprocessing pipeline and returns original, filtered, and metrics.
        """
        original_bgr = self.load_image(source)
        quality = QualityAssessment.evaluate(original_bgr)
        denoised = self.denoise_bilateral(original_bgr)
        enhanced = self.enhance_contrast(denoised)
        enhanced_gray = cv2.cvtColor(enhanced, cv2.COLOR_BGR2GRAY)

        return {
            "original_bgr": original_bgr,
            "enhanced_bgr": enhanced,
            "enhanced_gray": enhanced_gray,
            "quality": quality
        }
