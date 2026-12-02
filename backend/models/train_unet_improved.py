
from pathlib import Path
import random

import numpy as np
import torch
from PIL import Image
from torch import nn
from torch.utils.data import Dataset, DataLoader
from sklearn.model_selection import train_test_split

from train_unet import UNet

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data" / "segmentation"
MODEL_PATH = ROOT / "backend" / "models" / "unet_crack_improved.pth"

DEVICE = torch.device("cpu")
IMAGE_SIZE = (256, 256)
BATCH_SIZE = 4
EPOCHS = 20
SEED = 42
THRESHOLD = 0.5


class CrackDataset(Dataset):
    def __init__(self, ids, augment=False):
        self.ids = ids
        self.augment = augment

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
        mask = np.asarray(mask) > 127

        if self.augment:
            if random.random() > 0.5:
                image = np.fliplr(image)
                mask = np.fliplr(mask)

            if random.random() > 0.5:
                image = np.flipud(image)
                mask = np.flipud(mask)

            rotations = random.randint(0, 3)
            image = np.rot90(image, rotations)
            mask = np.rot90(mask, rotations)

        image_tensor = torch.from_numpy(
            image.transpose(2, 0, 1).copy()
        )

        mask_tensor = torch.from_numpy(
            mask.astype(np.float32)[None, ...].copy()
        )

        return image_tensor, mask_tensor


def dice_loss(logits, targets):
    probabilities = torch.sigmoid(logits)

    intersection = (probabilities * targets).sum(
        dim=(1, 2, 3)
    )

    denominator = (
        probabilities.sum(dim=(1, 2, 3))
        + targets.sum(dim=(1, 2, 3))
    )

    dice = (2 * intersection + 1e-7) / (
        denominator + 1e-7
    )

    return 1 - dice.mean()


def calculate_metrics(model, loader):
    model.eval()

    intersection = 0
    predicted_pixels = 0
    actual_pixels = 0

    with torch.no_grad():
        for images, masks in loader:
            probabilities = torch.sigmoid(model(images))
            predictions = probabilities >= THRESHOLD
            targets = masks >= 0.5

            intersection += (
                predictions & targets
            ).sum().item()

            predicted_pixels += predictions.sum().item()
            actual_pixels += targets.sum().item()

    iou = intersection / (
        predicted_pixels + actual_pixels
        - intersection + 1e-7
    )

    dice = (2 * intersection) / (
        predicted_pixels + actual_pixels + 1e-7
    )

    return iou, dice


def main():
    torch.manual_seed(SEED)
    np.random.seed(SEED)
    random.seed(SEED)

    ids = sorted(
        p.stem for p in (DATA / "images").glob("*.png")
        if (DATA / "masks" / p.name).exists()
    )

    train_ids, val_ids = train_test_split(
        ids, test_size=0.2, random_state=SEED
    )

    train_loader = DataLoader(
        CrackDataset(train_ids, augment=True),
        batch_size=BATCH_SIZE,
        shuffle=True,
        num_workers=0
    )

    val_loader = DataLoader(
        CrackDataset(val_ids, augment=False),
        batch_size=BATCH_SIZE,
        shuffle=False,
        num_workers=0
    )

    model = UNet().to(DEVICE)

    optimizer = torch.optim.Adam(
        model.parameters(), lr=0.0005
    )

    bce_loss = nn.BCEWithLogitsLoss(
        pos_weight=torch.tensor([20.0], device=DEVICE)
    )

    best_dice = -1.0

    print("Training images:", len(train_ids))
    print("Validation images:", len(val_ids))
    print("Device:", DEVICE)

    for epoch in range(EPOCHS):
        model.train()
        total_loss = 0.0

        for images, masks in train_loader:
            images = images.to(DEVICE)
            masks = masks.to(DEVICE)

            optimizer.zero_grad()

            logits = model(images)

            loss = (
                bce_loss(logits, masks)
                + dice_loss(logits, masks)
            )

            loss.backward()
            optimizer.step()

            total_loss += loss.item() * images.size(0)

        iou, dice = calculate_metrics(model, val_loader)

        average_loss = total_loss / len(train_ids)

        print(
            f"Epoch {epoch + 1}/{EPOCHS} | "
            f"Loss: {average_loss:.4f} | "
            f"IoU: {iou:.4f} | "
            f"Dice: {dice:.4f}"
        )

        if dice > best_dice:
            best_dice = dice

            MODEL_PATH.parent.mkdir(
                parents=True, exist_ok=True
            )

            torch.save(model.state_dict(), MODEL_PATH)

            print("Best model saved.")

    print("\nTraining completed.")
    print("Best validation Dice:", round(best_dice, 4))
    print("Model saved at:", MODEL_PATH)


if __name__ == "__main__":
    main()
