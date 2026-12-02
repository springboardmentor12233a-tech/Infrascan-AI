
from pathlib import Path

import numpy as np
from PIL import Image
import torch
from torch import nn
from torch.utils.data import Dataset, DataLoader
from sklearn.model_selection import train_test_split

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data" / "segmentation"
MODEL_PATH = ROOT / "backend" / "models" / "unet_crack.pth"

DEVICE = torch.device("cpu")
IMAGE_SIZE = (256, 256)
BATCH_SIZE = 4
EPOCHS = 10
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
        ).convert("L").resize(IMAGE_SIZE, Image.Resampling.NEAREST)

        image_array = np.asarray(image, dtype=np.float32) / 255.0
        mask_array = (np.asarray(mask) > 127).astype(np.float32)

        image_tensor = torch.from_numpy(
            image_array.transpose(2, 0, 1).copy()
        )
        mask_tensor = torch.from_numpy(mask_array[None, ...].copy())

        return image_tensor, mask_tensor


def block(in_channels, out_channels):
    return nn.Sequential(
        nn.Conv2d(in_channels, out_channels, 3, padding=1),
        nn.ReLU(inplace=True),
        nn.Conv2d(out_channels, out_channels, 3, padding=1),
        nn.ReLU(inplace=True),
    )


class UNet(nn.Module):
    def __init__(self):
        super().__init__()
        self.enc1 = block(3, 16)
        self.enc2 = block(16, 32)
        self.enc3 = block(32, 64)
        self.pool = nn.MaxPool2d(2)

        self.bottleneck = block(64, 128)

        self.up3 = nn.ConvTranspose2d(128, 64, 2, stride=2)
        self.dec3 = block(128, 64)
        self.up2 = nn.ConvTranspose2d(64, 32, 2, stride=2)
        self.dec2 = block(64, 32)
        self.up1 = nn.ConvTranspose2d(32, 16, 2, stride=2)
        self.dec1 = block(32, 16)
        self.output = nn.Conv2d(16, 1, 1)

    def forward(self, x):
        e1 = self.enc1(x)
        e2 = self.enc2(self.pool(e1))
        e3 = self.enc3(self.pool(e2))
        b = self.bottleneck(self.pool(e3))

        d3 = self.dec3(torch.cat([self.up3(b), e3], dim=1))
        d2 = self.dec2(torch.cat([self.up2(d3), e2], dim=1))
        d1 = self.dec1(torch.cat([self.up1(d2), e1], dim=1))

        return self.output(d1)


def main():
    torch.manual_seed(SEED)
    np.random.seed(SEED)

    ids = sorted(
        p.stem for p in (DATA / "images").glob("*.png")
        if (DATA / "masks" / p.name).exists()
    )

    train_ids, val_ids = train_test_split(
        ids, test_size=0.2, random_state=SEED
    )

    train_loader = DataLoader(
        CrackDataset(train_ids),
        batch_size=BATCH_SIZE,
        shuffle=True,
        num_workers=0,
    )
    val_loader = DataLoader(
        CrackDataset(val_ids),
        batch_size=BATCH_SIZE,
        shuffle=False,
        num_workers=0,
    )

    model = UNet().to(DEVICE)
    optimizer = torch.optim.Adam(model.parameters(), lr=0.001)
    criterion = nn.BCEWithLogitsLoss(
    pos_weight=torch.tensor([20.0], device=DEVICE)
)

    print(f"Training images: {len(train_ids)}")
    print(f"Validation images: {len(val_ids)}")
    print(f"Device: {DEVICE}")

    for epoch in range(EPOCHS):
        model.train()
        train_loss = 0.0

        for images, masks in train_loader:
            images, masks = images.to(DEVICE), masks.to(DEVICE)
            optimizer.zero_grad()
            logits = model(images)
            loss = criterion(logits, masks)
            loss.backward()
            optimizer.step()
            train_loss += loss.item() * images.size(0)

        model.eval()
        val_loss = 0.0

        with torch.no_grad():
            for images, masks in val_loader:
                logits = model(images.to(DEVICE))
                loss = criterion(logits, masks.to(DEVICE))
                val_loss += loss.item() * images.size(0)

        print(
            f"Epoch {epoch + 1}/{EPOCHS} | "
            f"train_loss={train_loss / len(train_ids):.4f} | "
            f"val_loss={val_loss / len(val_ids):.4f}"
        )

    MODEL_PATH.parent.mkdir(parents=True, exist_ok=True)
    torch.save(model.state_dict(), MODEL_PATH)
    print(f"Model saved: {MODEL_PATH}")


if __name__ == "__main__":
    main()
