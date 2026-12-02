from pathlib import Path
import numpy as np
import matplotlib.pyplot as plt
from matplotlib.colors import ListedColormap
from PIL import Image
from scipy.io import loadmat

SOURCE = Path(
    r"C:\Users\TANISHKA\Downloads\CrackForest-dataset-master-infrascan-yolo"
    r"\CrackForest-dataset-master"
)

image = Image.open(SOURCE / "image" / "084.jpg").convert("RGB")

data = loadmat(SOURCE / "groundTruth" / "084.mat")
segmentation = data["groundTruth"][0, 0]["Segmentation"]

masked = np.ma.masked_where(segmentation == 1, segmentation)

fig, axes = plt.subplots(1, 3, figsize=(16, 6))

axes[0].imshow(image)
axes[0].set_title("Original Image")

axes[1].imshow(segmentation, cmap="tab10", vmin=1, vmax=4)
axes[1].set_title("Ground Truth Labels")

axes[2].imshow(image)
axes[2].imshow(
    masked,
    cmap=ListedColormap(["red", "magenta", "cyan"]),
    vmin=2,
    vmax=4,
    alpha=0.55
)
axes[2].set_title("Original + Annotation Overlay")

for ax in axes:
    ax.axis("off")

plt.tight_layout()

output = Path(__file__).resolve().parent / "m3_annotation_overlay.png"
plt.savefig(output, dpi=150)
plt.show()

print("Saved:", output)