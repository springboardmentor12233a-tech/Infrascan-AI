
from pathlib import Path

import numpy as np
import torch
from PIL import Image
from train_unet import UNet

ROOT = Path(__file__).resolve().parents[2]
IMAGE_DIR = ROOT / "data" / "segmentation" / "images"
OUTPUT_DIR = ROOT / "data" / "segmentation" / "predictions"
MODEL_PATH = ROOT / "backend" / "models" / "unet_crack.pth"

IMAGE_SIZE = (256, 256)
THRESHOLD = 0.5
DEVICE = torch.device("cpu")


def main():
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    model = UNet().to(DEVICE)
    model.load_state_dict(
        torch.load(MODEL_PATH, map_location=DEVICE, weights_only=True)
    )
    model.eval()

    images = sorted(IMAGE_DIR.glob("*.png"))

    with torch.no_grad():
        for path in images:
            image = Image.open(path).convert("RGB").resize(IMAGE_SIZE)
            array = np.asarray(image, dtype=np.float32) / 255.0
            tensor = torch.from_numpy(
                array.transpose(2, 0, 1).copy()
            ).unsqueeze(0).to(DEVICE)

            probability = torch.sigmoid(model(tensor))[0, 0]
            mask = (probability >= THRESHOLD).cpu().numpy().astype(np.uint8) * 255

            Image.fromarray(mask).resize(
                (480, 320), Image.Resampling.NEAREST
            ).save(OUTPUT_DIR / path.name)

    print("Images processed:", len(images))
    print("Predicted masks saved to:", OUTPUT_DIR)


if __name__ == "__main__":
    main()
