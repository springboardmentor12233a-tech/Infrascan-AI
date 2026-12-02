from pathlib import Path
import matplotlib.pyplot as plt
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data" / "segmentation"

image_ids = ["001", "002", "003", "004", "005", "006"]

fig, axes = plt.subplots(6, 3, figsize=(12, 20))

for row, image_id in enumerate(image_ids):
    original = Image.open(
        DATA / "images" / f"{image_id}.png"
    ).convert("RGB")

    actual = Image.open(
        DATA / "masks" / f"{image_id}.png"
    ).convert("L")

    predicted = Image.open(
        DATA / "predictions_improved" / f"{image_id}.png"
    ).convert("L")

    axes[row, 0].imshow(original)
    axes[row, 0].set_title(f"{image_id} - Original")

    axes[row, 1].imshow(actual, cmap="gray")
    axes[row, 1].set_title("Actual Mask")

    axes[row, 2].imshow(predicted, cmap="gray")
    axes[row, 2].set_title("Predicted Mask")

    for ax in axes[row]:
        ax.axis("off")

plt.tight_layout()

output = ROOT / "backend" / "models" / "m3_unet_visual_comparison.png"
plt.savefig(output, dpi=150)
plt.show()

print("Comparison saved at:", output)