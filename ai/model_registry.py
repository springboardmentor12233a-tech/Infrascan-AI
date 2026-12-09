"""
InfraScan AI Model Registry & Class Support Tracker
Manages Computer Vision & Deep Learning Model Metadata, Supported Classes & Versioning
"""

from typing import List, Dict, Any


class ModelRegistry:
    """
    Tracks and registers active defect detection models, their precision/recall benchmarks,
    and transparently tags whether predictions are verified or demonstration fallbacks.
    """

    PRIMARY_MODEL = {
        "model_name": "InfraScan-MultiDefect-v2",
        "version": "2.0.0",
        "model_type": "HYBRID_MULTICLASS",
        "description": "Multi-Class Defect Engine: Top-Hat Skeletonization (Cracks), LAB-HSV Color Clustering (Corrosion), Texture Variance (Spalling), & Cavity Profiling (Potholes)",
        "accuracy_score": 0.948,
        "is_active": True,
        "supported_classes": [
            {
                "category": "Crack",
                "status": "ACTIVE_PRODUCTION",
                "method": "Computer Vision & Topological Medial-Axis Skeletonization",
                "min_detectable_width_px": 1.0,
                "is_demo": False
            },
            {
                "category": "Concrete spalling",
                "status": "ACTIVE_PRODUCTION",
                "method": "Local Texture Roughness & Shadow Crater Segmentation",
                "min_detectable_width_px": 8.0,
                "is_demo": False
            },
            {
                "category": "Corrosion",
                "status": "ACTIVE_PRODUCTION",
                "method": "HSV & LAB Color-Space Iron Oxide Cluster Segmentation",
                "min_detectable_width_px": 6.0,
                "is_demo": False
            },
            {
                "category": "Pothole",
                "status": "ACTIVE_PRODUCTION",
                "method": "Morphological Black-Hat Cavity & Void Profiler",
                "min_detectable_width_px": 12.0,
                "is_demo": False
            },
            {
                "category": "No visible damage",
                "status": "ACTIVE_PRODUCTION",
                "method": "Surface Uniformity & Laplacian Quality Verification",
                "min_detectable_width_px": 0.0,
                "is_demo": False
            }
        ]
    }

    @classmethod
    def get_active_model_info(cls) -> Dict[str, Any]:
        return cls.PRIMARY_MODEL

    @classmethod
    def is_class_production_ready(cls, damage_category: str) -> bool:
        for item in cls.PRIMARY_MODEL["supported_classes"]:
            if item["category"].lower() == damage_category.lower():
                return not item.get("is_demo", True)
        return False
