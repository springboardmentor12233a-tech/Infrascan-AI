from pathlib import Path
import shutil

import numpy as np
from PIL import Image
from scipy.io import loadmat

PROJECT_ROOT = Path(__file__).resolve().parents[2]

SOURCE_ROOT = Path(
    r"C:\Users\TANISHKA\Downloads\CrackForest-dataset-master-infrascan-yolo"
    r"\CrackForest-dataset-master"
)

OUTPUT_ROOT = PROJECT_ROOT / "data" / "segmentation"
IMAGE_OUTPUT = OUTPUT_ROOT / "images"
MASK_OUTPUT = OUTPUT_ROOT / "masks"

IMAGE_SIZE = (480, 320)  # width, height


def main():
    IMAGE_OUTPUT.mkdir(parents=True, exist_ok=True)
    MASK_OUTPUT.mkdir(parents=True, exist_ok=True)

    ground_truth_dir = SOURCE_ROOT / "groundTruth"
    image_dir = SOURCE_ROOT / "image"

    processed = 0
    skipped = []

    for mat_path in sorted(ground_truth_dir.glob("*.mat")):
        image_path = image_dir / f"{mat_path.stem}.jpg"

        if not image_path.exists():
            skipped.append(mat_path.stem)
            continue

        ground_truth = loadmat(mat_path)["groundTruth"][0, 0]
        segmentation = ground_truth["Segmentation"]

        image = Image.open(image_path).convert("RGB")

        if image.size != IMAGE_SIZE:
            image = image.resize(IMAGE_SIZE, Image.Resampling.BILINEAR)

        # Candidate crack class identified from the visual preview.
        mask_array = (segmentation == 2).astype(np.uint8) * 255
        mask = Image.fromarray(mask_array)

        image.save(IMAGE_OUTPUT / f"{mat_path.stem}.png")
        mask.save(MASK_OUTPUT / f"{mat_path.stem}.png")

        processed += 1

    print("Image-mask pairs prepared:", processed)
    print("Skipped unmatched masks:", len(skipped))
    print("Output directory:", OUTPUT_ROOT)


if __name__ == "__main__":
    main()