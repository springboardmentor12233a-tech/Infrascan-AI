
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SOURCE_DIR = ROOT / "data" / "segmentation" / "images"
OUTPUT_DIR = ROOT / "data" / "segmentation" / "preprocessed"

IMAGE_SIZE = (256, 256)


def main():
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    images = sorted(SOURCE_DIR.glob("*.png"))

    if not images:
        raise SystemExit(f"No PNG images found in {SOURCE_DIR}")

    for path in images:
        image = Image.open(path).convert("RGB")
        image = image.resize(IMAGE_SIZE, Image.Resampling.BILINEAR)

        # Normalize to [0, 1], then save as 8-bit RGB.
        array = np.asarray(image, dtype=np.float32) / 255.0
        normalized = (array * 255).round().astype(np.uint8)

        Image.fromarray(normalized).save(OUTPUT_DIR / path.name)

    print("Images preprocessed:", len(images))
    print("Output size:", f"{IMAGE_SIZE[0]}x{IMAGE_SIZE[1]}")
    print("Output directory:", OUTPUT_DIR)


if __name__ == "__main__":
    main()
