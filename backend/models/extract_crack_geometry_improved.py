
import csv
from pathlib import Path

import cv2
import numpy as np

# Project root and prediction-mask folder
PROJECT_ROOT = Path(__file__).resolve().parents[2]
MASK_DIR = PROJECT_ROOT / "data" / "segmentation" / "predictions_improved"
OUTPUT_FILE = PROJECT_ROOT / "data" / "segmentation" / "crack_geometry_improved.csv"

def extract_geometry(mask_path):
    mask = cv2.imread(str(mask_path), cv2.IMREAD_GRAYSCALE)

    if mask is None:
        print(f"Warning: Could not read {mask_path.name}")
        return None

    # Convert the predicted mask into binary foreground/background
    binary = np.where(mask > 127, 255, 0).astype(np.uint8)

    image_height, image_width = binary.shape
    total_pixels = image_height * image_width
    crack_area = int(np.count_nonzero(binary))

    if crack_area == 0:
        return {
            "image": mask_path.name,
            "image_width_px": image_width,
            "image_height_px": image_height,
            "crack_area_px": 0,
            "crack_length_px_approx": 0.0,
            "bbox_width_px": 0,
            "bbox_height_px": 0,
            "crack_coverage_percent": 0.0,
        }

    # Bounding box around all detected foreground pixels
    points = cv2.findNonZero(binary)
    x, y, width, height = cv2.boundingRect(points)

    # Skeleton approximates the centerline of the detected crack.
    # This is an approximation, not a physical crack-width measurement.
    skeleton = np.zeros_like(binary)
    working = binary.copy()
    kernel = cv2.getStructuringElement(cv2.MORPH_CROSS, (3, 3))

    while cv2.countNonZero(working) > 0:
        eroded = cv2.erode(working, kernel)
        opened = cv2.dilate(eroded, kernel)
        edge = cv2.subtract(working, opened)
        skeleton = cv2.bitwise_or(skeleton, edge)
        working = eroded

    # Approximate centerline length using 8-neighbour pixel distances
    skeleton_pixels = skeleton > 0
    horizontal = np.count_nonzero(
        skeleton_pixels[:, 1:] & skeleton_pixels[:, :-1]
    )
    vertical = np.count_nonzero(
        skeleton_pixels[1:, :] & skeleton_pixels[:-1, :]
    )
    diagonal_1 = np.count_nonzero(
        skeleton_pixels[1:, 1:] & skeleton_pixels[:-1, :-1]
    )
    diagonal_2 = np.count_nonzero(
        skeleton_pixels[1:, :-1] & skeleton_pixels[:-1, 1:]
    )

    length_px = (
        np.count_nonzero(skeleton_pixels)
        + (np.sqrt(2) - 1) * (diagonal_1 + diagonal_2)
    )

    coverage = 100.0 * crack_area / total_pixels

    return {
        "image": mask_path.name,
        "image_width_px": image_width,
        "image_height_px": image_height,
        "crack_area_px": crack_area,
        "crack_length_px_approx": round(float(length_px), 2),
        "bbox_width_px": width,
        "bbox_height_px": height,
        "crack_coverage_percent": round(coverage, 4),
    }


def main():
    if not MASK_DIR.exists():
        raise FileNotFoundError(f"Prediction folder not found: {MASK_DIR}")

    mask_files = sorted(
        p for p in MASK_DIR.iterdir()
        if p.is_file() and p.suffix.lower() in {".png", ".jpg", ".jpeg", ".bmp"}
    )

    if not mask_files:
        raise FileNotFoundError(f"No prediction masks found in {MASK_DIR}")

    OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    results = []

    for mask_path in mask_files:
        result = extract_geometry(mask_path)
        if result is not None:
            results.append(result)

    fieldnames = [
        "image",
        "image_width_px",
        "image_height_px",
        "crack_area_px",
        "crack_length_px_approx",
        "bbox_width_px",
        "bbox_height_px",
        "crack_coverage_percent",
    ]

    with OUTPUT_FILE.open("w", newline="", encoding="utf-8") as csv_file:
        writer = csv.DictWriter(csv_file, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(results)

    print(f"Masks found: {len(mask_files)}")
    print(f"Results written: {len(results)}")
    print(f"CSV saved to: {OUTPUT_FILE}")


if __name__ == "__main__":
    main()
