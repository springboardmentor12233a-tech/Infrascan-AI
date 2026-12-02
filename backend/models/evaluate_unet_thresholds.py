
from pathlib import Path

import numpy as np
import torch
from PIL import Image
from torch.utils.data import Dataset, DataLoader
from sklearn.model_selection import train_test_split

from train_unet import UNet

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data" / "segmentation"
MODEL_PATH = ROOT / "backend" / "models" / "unet_crack.pth"

IMAGE_SIZE = (256, 256)
BATCH_SIZE = 4
THRESHOLDS = [0.3, 0.4, 0.5, 0.6]
DEVICE = torch.device("cpu")
SEED = 42


class CrackDataset(Dataset):
    def __init__(self, ids):
        self.ids = ids

    def __len__(self):
        return len(self.ids)

    def __getitem__(self, index):
        image_id = self.ids[index]

        image = Image.open(
            DATA / "images" / f"{image_id}.png"
        ).convert("RGB").resize(IMAGE_SIZE)

        mask = Image.open(
            DATA / "masks" / f"{image_id}.png"
        ).convert("L").resize(
            IMAGE_SIZE, Image.Resampling.NEAREST
        )

        image = np.asarray(image, dtype=np.float32) / 255.0
        mask = (np.asarray(mask) > 127).astype(np.float32)

        image = torch.from_numpy(
            image.transpose(2, 0, 1).copy()
        )
        mask = torch.from_numpy(mask[None, ...].copy())

        return image, mask


def main():
    ids = sorted(
        p.stem for p in (DATA / "images").glob("*.png")
        if (DATA / "masks" / p.name).exists()
    )

    _, val_ids = train_test_split(
        ids, test_size=0.2, random_state=SEED
    )

    model = UNet().to(DEVICE)

    state = torch.load(
        MODEL_PATH,
        map_location=DEVICE,
        weights_only=True
    )
    model.load_state_dict(state)
    model.eval()

    loader = DataLoader(
        CrackDataset(val_ids),
        batch_size=BATCH_SIZE,
        shuffle=False,
        num_workers=0
    )

    stats = {
        threshold: {
            "intersection": 0,
            "predicted": 0,
            "actual": 0,
            "correct": 0,
            "total": 0
        }
        for threshold in THRESHOLDS
    }

    with torch.no_grad():
        for images, masks in loader:
            probabilities = torch.sigmoid(model(images))
            targets = masks >= 0.5

            for threshold in THRESHOLDS:
                predictions = probabilities >= threshold
                result = stats[threshold]

                result["intersection"] += (
                    predictions & targets
                ).sum().item()

                result["predicted"] += predictions.sum().item()
                result["actual"] += targets.sum().item()

                result["correct"] += (
                    predictions == targets
                ).sum().item()

                result["total"] += targets.numel()

    print(f"Validation images: {len(val_ids)}")
    print("\nTHRESHOLD COMPARISON")

    for threshold, result in stats.items():
        epsilon = 1e-7

        intersection = result["intersection"]
        predicted = result["predicted"]
        actual = result["actual"]

        union = predicted + actual - intersection

        iou = intersection / (union + epsilon)
        dice = (2 * intersection) / (
            predicted + actual + epsilon
        )
        accuracy = result["correct"] / result["total"]

        print(f"\nThreshold: {threshold}")
        print(f"IoU: {iou:.4f} ({iou * 100:.2f}%)")
        print(f"Dice: {dice:.4f} ({dice * 100:.2f}%)")
        print(
            f"Pixel Accuracy: {accuracy:.4f} "
            f"({accuracy * 100:.2f}%)"
        )


if __name__ == "__main__":
    main()
