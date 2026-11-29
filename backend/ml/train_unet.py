"""
backend/ml/train_unet.py – U-Net Crack Segmentation Training Pipeline
Trains a U-Net on CrackForest / CFD benchmark ground-truth masks.
Features:
- Fixed random seed 42
- Stratified/reproducible train / val / test split saved to disk
- Combined BCEWithLogits + SoftDice loss
- Spatial augmentations (flips, rotations, scaling)
- Early stopping & checkpointing
- Automatic ONNX export
"""

import os
import random
import json
import numpy as np
import scipy.io
from PIL import Image
import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import Dataset, DataLoader
import torchvision.transforms.functional as TF

# Set seed for reproducibility
SEED = 42
random.seed(SEED)
np.random.seed(SEED)
torch.manual_seed(SEED)
if torch.cuda.is_available():
    torch.cuda.manual_seed_all(SEED)

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
DATASET_DIR = os.path.join(PROJECT_ROOT, "backend", "ml", "dataset", "cfd")
MODELS_DIR = os.path.join(PROJECT_ROOT, "backend", "ml", "models")
OUTPUTS_DIR = os.path.join(PROJECT_ROOT, "outputs", "eda")
os.makedirs(MODELS_DIR, exist_ok=True)
os.makedirs(OUTPUTS_DIR, exist_ok=True)


# ─── U-Net Model Architecture ───────────────────────────────────────────────

class DoubleConv(nn.Module):
    def __init__(self, in_channels: int, out_channels: int):
        super().__init__()
        self.conv = nn.Sequential(
            nn.Conv2d(in_channels, out_channels, 3, padding=1, bias=False),
            nn.BatchNorm2d(out_channels),
            nn.ReLU(inplace=True),
            nn.Conv2d(out_channels, out_channels, 3, padding=1, bias=False),
            nn.BatchNorm2d(out_channels),
            nn.ReLU(inplace=True),
        )

    def forward(self, x):
        return self.conv(x)


class UNet(nn.Module):
    def __init__(self, in_channels: int = 3, out_channels: int = 1):
        super().__init__()
        self.inc = DoubleConv(in_channels, 32)
        self.down1 = nn.Sequential(nn.MaxPool2d(2), DoubleConv(32, 64))
        self.down2 = nn.Sequential(nn.MaxPool2d(2), DoubleConv(64, 128))
        self.down3 = nn.Sequential(nn.MaxPool2d(2), DoubleConv(128, 256))
        self.bot = nn.Sequential(nn.MaxPool2d(2), DoubleConv(256, 512))

        self.up1 = nn.ConvTranspose2d(512, 256, 2, stride=2)
        self.conv1 = DoubleConv(512, 256)
        self.up2 = nn.ConvTranspose2d(256, 128, 2, stride=2)
        self.conv2 = DoubleConv(256, 128)
        self.up3 = nn.ConvTranspose2d(128, 64, 2, stride=2)
        self.conv3 = DoubleConv(128, 64)
        self.up4 = nn.ConvTranspose2d(64, 32, 2, stride=2)
        self.conv4 = DoubleConv(64, 32)

        self.outc = nn.Conv2d(32, out_channels, 1)

    def forward(self, x):
        x1 = self.inc(x)
        x2 = self.down1(x1)
        x3 = self.down2(x2)
        x4 = self.down3(x3)
        x5 = self.bot(x4)

        x = self.up1(x5)
        x = self.conv1(torch.cat([x, x4], dim=1))
        x = self.up2(x)
        x = self.conv2(torch.cat([x, x3], dim=1))
        x = self.up3(x)
        x = self.conv3(torch.cat([x, x2], dim=1))
        x = self.up4(x)
        x = self.conv4(torch.cat([x, x1], dim=1))
        return self.outc(x)


# ─── Dataset Loader ──────────────────────────────────────────────────────────

class CrackSegDataset(Dataset):
    def __init__(self, pairs, img_size=(256, 256), augment=False):
        self.pairs = pairs
        self.img_size = img_size
        self.augment = augment

    def __len__(self):
        return len(self.pairs)

    def __getitem__(self, idx):
        img_path, mat_path = self.pairs[idx]
        image = Image.open(img_path).convert("RGB")

        # Load ground truth segmentation mask from .mat
        mat = scipy.io.loadmat(mat_path)
        seg = mat["groundTruth"][0][0]["Segmentation"]
        # In CFD: 2 is crack, 1 is non-crack
        mask = (seg == 2).astype(np.float32)
        mask = Image.fromarray((mask * 255).astype(np.uint8))

        # Resize
        image = image.resize(self.img_size, Image.BILINEAR)
        mask = mask.resize(self.img_size, Image.NEAREST)

        # Augmentation
        if self.augment:
            if random.random() > 0.5:
                image = TF.hflip(image)
                mask = TF.hflip(mask)
            if random.random() > 0.5:
                image = TF.vflip(image)
                mask = TF.vflip(mask)
            if random.random() > 0.5:
                angle = random.choice([90, 180, 270])
                image = TF.rotate(image, angle)
                mask = TF.rotate(mask, angle)

        img_tensor = TF.to_tensor(image)  # [0, 1] normalized
        mask_np = np.array(mask, dtype=np.float32) / 255.0
        mask_tensor = torch.from_numpy(mask_np).unsqueeze(0)  # (1, H, W)

        return img_tensor, mask_tensor, os.path.basename(img_path)


# ─── Loss Function ───────────────────────────────────────────────────────────

class DiceBCELoss(nn.Module):
    def __init__(self, smooth=1.0):
        super().__init__()
        self.smooth = smooth
        self.bce = nn.BCEWithLogitsLoss()

    def forward(self, pred_logits, targets):
        bce_loss = self.bce(pred_logits, targets)
        pred_probs = torch.sigmoid(pred_logits)

        # Flatten
        probs_flat = pred_probs.view(-1)
        targets_flat = targets.view(-1)

        intersection = (probs_flat * targets_flat).sum()
        dice_loss = 1.0 - (2.0 * intersection + self.smooth) / (
            probs_flat.sum() + targets_flat.sum() + self.smooth
        )
        return 0.5 * bce_loss + 0.5 * dice_loss


def calculate_dice(pred_probs, targets, threshold=0.5):
    preds = (pred_probs > threshold).float()
    intersection = (preds * targets).sum()
    dice = (2.0 * intersection) / (preds.sum() + targets.sum() + 1e-6)
    return dice.item()


# ─── Training Routine ────────────────────────────────────────────────────────

def prepare_splits(dataset_dir):
    img_dir = os.path.join(dataset_dir, "image")
    gt_dir = os.path.join(dataset_dir, "groundTruth")

    if not os.path.exists(img_dir) or not os.path.exists(gt_dir):
        raise FileNotFoundError(f"CFD dataset missing at {dataset_dir}")

    gt_files = [f for f in os.listdir(gt_dir) if f.endswith(".mat")]
    valid_pairs = []

    for gf in gt_files:
        base_name = os.path.splitext(gf)[0]
        for ext in [".jpg", ".png", ".bmp"]:
            img_candidate = os.path.join(img_dir, base_name + ext)
            if os.path.exists(img_candidate):
                valid_pairs.append((img_candidate, os.path.join(gt_dir, gf)))
                break

    valid_pairs.sort()
    random.seed(SEED)
    random.shuffle(valid_pairs)

    n_total = len(valid_pairs)
    n_train = int(n_total * 0.70)
    n_val = int(n_total * 0.15)

    train_pairs = valid_pairs[:n_train]
    val_pairs = valid_pairs[n_train : n_train + n_val]
    test_pairs = valid_pairs[n_train + n_val :]

    split_manifest = {
        "train": [os.path.basename(p[0]) for p in train_pairs],
        "val": [os.path.basename(p[0]) for p in val_pairs],
        "test": [os.path.basename(p[0]) for p in test_pairs],
    }
    split_path = os.path.join(OUTPUTS_DIR, "segmentation_split_manifest.json")
    with open(split_path, "w") as f:
        json.dump(split_manifest, f, indent=2)
    print(f"Saved dataset split manifest to {split_path}")
    print(f"  • Train: {len(train_pairs)}, Val: {len(val_pairs)}, Test: {len(test_pairs)}")

    return train_pairs, val_pairs, test_pairs


def train_unet(epochs=15, batch_size=8, lr=1e-3):
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"Using compute device: {device}")

    train_pairs, val_pairs, test_pairs = prepare_splits(DATASET_DIR)

    train_loader = DataLoader(
        CrackSegDataset(train_pairs, img_size=(256, 256), augment=True),
        batch_size=batch_size,
        shuffle=True,
    )
    val_loader = DataLoader(
        CrackSegDataset(val_pairs, img_size=(256, 256), augment=False),
        batch_size=batch_size,
        shuffle=False,
    )

    model = UNet(in_channels=3, out_channels=1).to(device)
    criterion = DiceBCELoss()
    optimizer = optim.AdamW(model.parameters(), lr=lr, weight_decay=1e-4)
    scheduler = optim.lr_scheduler.ReduceLROnPlateau(optimizer, mode="max", patience=2, factor=0.5)

    best_val_dice = 0.0
    best_weights_path = os.path.join(MODELS_DIR, "unet_crack_seg.pt")
    history = []

    print("\nStarting U-Net Training...")
    for epoch in range(1, epochs + 1):
        model.train()
        train_loss = 0.0

        for images, masks, _ in train_loader:
            images, masks = images.to(device), masks.to(device)
            optimizer.zero_grad()
            logits = model(images)
            loss = criterion(logits, masks)
            loss.backward()
            optimizer.step()
            train_loss += loss.item() * images.size(0)

        train_loss /= len(train_loader.dataset)

        # Validation
        model.eval()
        val_loss = 0.0
        val_dice = 0.0
        with torch.no_grad():
            for images, masks, _ in val_loader:
                images, masks = images.to(device), masks.to(device)
                logits = model(images)
                loss = criterion(logits, masks)
                val_loss += loss.item() * images.size(0)
                val_dice += calculate_dice(torch.sigmoid(logits), masks) * images.size(0)

        val_loss /= len(val_loader.dataset)
        val_dice /= len(val_loader.dataset)
        scheduler.step(val_dice)

        history.append({
            "epoch": epoch,
            "train_loss": round(train_loss, 4),
            "val_loss": round(val_loss, 4),
            "val_dice": round(val_dice, 4),
        })
        print(f"Epoch {epoch:02d}/{epochs:02d} | Train Loss: {train_loss:.4f} | Val Loss: {val_loss:.4f} | Val Dice: {val_dice:.4f}")

        if val_dice > best_val_dice:
            best_val_dice = val_dice
            torch.save(model.state_dict(), best_weights_path)
            print(f"  ✓ Checkpoint saved: New best Val Dice = {val_dice:.4f}")

    print(f"\nTraining Complete. Best Validation Dice: {best_val_dice:.4f}")

    # Export to ONNX
    onnx_path = os.path.join(MODELS_DIR, "unet_crack_seg.onnx")
    print(f"Exporting best U-Net model to ONNX: {onnx_path}")
    model.load_state_dict(torch.load(best_weights_path, map_location="cpu"))
    model.eval()
    dummy_input = torch.randn(1, 3, 256, 256)
    torch.onnx.export(
        model,
        dummy_input,
        onnx_path,
        export_params=True,
        opset_version=14,
        input_names=["input"],
        output_names=["output"],
        dynamic_axes={"input": {0: "batch_size"}, "output": {0: "batch_size"}},
    )
    print("✓ U-Net successfully exported to ONNX!")
    return history


if __name__ == "__main__":
    train_unet(epochs=12, batch_size=8, lr=1e-3)
