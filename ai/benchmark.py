"""
InfraScan Performance Benchmark Suite
Measures Inference Latency, Skeletonization Throughput & PDF Generation Speed
"""

import sys
import os
import time
import io
import cv2
import numpy as np

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from ai import (
    ImagePreprocessor,
    CrackDetector,
    CrackSegmentor,
    GeometryEngine,
    SeverityEngine,
    ExplainabilityEngine
)


def generate_synthetic_concrete(width: int, height: int) -> np.ndarray:
    """Generates synthetic concrete image with surface cracking at specified resolution."""
    img = np.full((height, width, 3), 170, dtype=np.uint8)
    noise = np.random.normal(0, 6, (height, width, 3)).astype(np.int16)
    img = np.clip(img.astype(np.int16) + noise, 0, 255).astype(np.uint8)

    # Multi-point crack path
    num_points = max(4, width // 100)
    xs = np.linspace(width * 0.1, width * 0.9, num_points).astype(np.int32)
    ys = (height * 0.45 + np.random.randint(-40, 40, num_points)).astype(np.int32)
    pts = np.column_stack((xs, ys)).reshape((-1, 1, 2))
    cv2.polylines(img, [pts], False, (35, 35, 35), max(2, int(height * 0.008)))
    return img


def run_benchmark():
    resolutions = [
        ("VGA (640x480)", 640, 480),
        ("HD (1280x720)", 1280, 720),
        ("Full HD (1920x1080)", 1920, 1080)
    ]

    print("=" * 70)
    print("INFRASCAN COMPUTER VISION PIPELINE PERFORMANCE BENCHMARK")
    print("=" * 70)

    preprocessor = ImagePreprocessor()
    detector = CrackDetector()
    segmentor = CrackSegmentor()

    results = []

    for label, w, h in resolutions:
        img = generate_synthetic_concrete(w, h)
        iterations = 5

        # Warmup
        _ = preprocessor.process(img)

        # 1. Preprocessing latency
        t0 = time.perf_counter()
        for _ in range(iterations):
            prep_res = preprocessor.process(img)
        t_prep = (time.perf_counter() - t0) / iterations

        # 2. Crack detection latency
        t0 = time.perf_counter()
        for _ in range(iterations):
            det_res = detector.detect(prep_res["enhanced_gray"])
        t_det = (time.perf_counter() - t0) / iterations

        # 3. Segmentation & Skeletonization latency
        t0 = time.perf_counter()
        for _ in range(iterations):
            seg_res = segmentor.segment(det_res["binary_mask"])
        t_seg = (time.perf_counter() - t0) / iterations

        # 4. Geometry calculation latency
        t0 = time.perf_counter()
        for _ in range(iterations):
            geom_res = GeometryEngine.compute_geometry(
                seg_res["refined_mask"], seg_res["skeleton_mask"],
                seg_res["branch_points_count"], seg_res["endpoints_count"],
                mm_per_pixel=0.25
            )
        t_geom = (time.perf_counter() - t0) / iterations

        # 5. Severity scoring latency
        t0 = time.perf_counter()
        for _ in range(iterations):
            sev_res = SeverityEngine.evaluate(det_res["has_damage"], geom_res, "Bridge")
        t_sev = (time.perf_counter() - t0) / iterations

        # 6. Heatmap & HUD overlay generation latency
        t0 = time.perf_counter()
        for _ in range(iterations):
            _ = ExplainabilityEngine.create_heatmap(img, seg_res["refined_mask"])
            _ = ExplainabilityEngine.create_hud_overlay(
                img, seg_res["refined_mask"], seg_res["skeleton_mask"],
                det_res["bounding_boxes"], {"severity": sev_res["severity"]}
            )
        t_visual = (time.perf_counter() - t0) / iterations

        total_latency = t_prep + t_det + t_seg + t_geom + t_sev + t_visual
        fps = 1.0 / total_latency if total_latency > 0 else 0

        results.append({
            "resolution": label,
            "prep_ms": round(t_prep * 1000, 2),
            "det_ms": round(t_det * 1000, 2),
            "seg_ms": round(t_seg * 1000, 2),
            "geom_ms": round(t_geom * 1000, 2),
            "visual_ms": round(t_visual * 1000, 2),
            "total_ms": round(total_latency * 1000, 2),
            "fps": round(fps, 1),
            "crack_length_px": geom_res["crack_length_px"],
            "max_width_px": geom_res["max_crack_width_px"],
            "severity": sev_res["severity"]
        })

    # Print summary table
    print(f"{'Resolution':<20} | {'Prep':<8} | {'Detect':<8} | {'Skeleton':<8} | {'Visual':<8} | {'Total':<10} | {'Throughput'}")
    print("-" * 75)
    for r in results:
        print(f"{r['resolution']:<20} | {r['prep_ms']:>5} ms | {r['det_ms']:>5} ms | {r['seg_ms']:>5} ms | {r['visual_ms']:>5} ms | {r['total_ms']:>7} ms | {r['fps']:>5} FPS")
    print("=" * 70)
    print("BENCHMARK COMPLETED SUCCESSFULLY")


if __name__ == "__main__":
    run_benchmark()
