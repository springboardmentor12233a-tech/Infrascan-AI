
from pathlib import Path

import csv
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
IMAGE_DIR = ROOT / "data" / "segmentation" / "images"
OUTPUT_FILE = ROOT / "data" / "segmentation" / "image_quality_report.csv"


def assess_image(path):
    image = cv2.imread(str(path))

    if image is None:
        return {
            "image": path.name,
            "width": 0,
            "height": 0,
            "brightness_mean": "",
            "contrast_std": "",
            "blur_score": "",
            "status": "UNREADABLE",
        }

    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    height, width = gray.shape

    brightness = float(np.mean(gray))
    contrast = float(np.std(gray))
    blur_score = float(cv2.Laplacian(gray, cv2.CV_64F).var())

    status = "OK"
    if brightness < 30:
        status = "LOW_BRIGHTNESS"
    elif brightness > 225:
        status = "HIGH_BRIGHTNESS"
    elif blur_score < 50:
        status = "POSSIBLY_BLURRY"

    return {
        "image": path.name,
        "width": width,
        "height": height,
        "brightness_mean": round(brightness, 2),
        "contrast_std": round(contrast, 2),
        "blur_score": round(blur_score, 2),
        "status": status,
    }


def main():
    try:
        import cv2  # noqa: F401
    except ImportError:
        raise SystemExit(
            "OpenCV is missing. Install it with: "
            "python -m pip install opencv-python"
        )

    images = sorted(IMAGE_DIR.glob("*.png"))
    if not images:
        raise SystemExit(f"No PNG images found in {IMAGE_DIR}")

    results = [assess_image(path) for path in images]

    OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT_FILE.open("w", newline="", encoding="utf-8") as file:
        writer = csv.DictWriter(file, fieldnames=results[0].keys())
        writer.writeheader()
        writer.writerows(results)

    print("Images assessed:", len(results))
    print("Status summary:")
    for status in sorted({row["status"] for row in results}):
        print(status, ":", sum(row["status"] == status for row in results))
    print("Report saved:", OUTPUT_FILE)


if __name__ == "__main__":
    main()
