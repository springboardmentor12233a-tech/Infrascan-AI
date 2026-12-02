from pathlib import Path

import cv2
import numpy as np
import torch
from train_unet import UNet


PROJECT_ROOT = Path(__file__).resolve().parents[2]

IMAGE_DIR = PROJECT_ROOT / "data" / "segmentation" / "preprocessed"
OUTPUT_DIR = PROJECT_ROOT / "data" / "segmentation" / "predictions_improved"
MODEL_PATH = PROJECT_ROOT / "backend" / "models" / "unet_crack_improved.pth"

IMAGE_SIZE = 256
THRESHOLD = 0.5


def main():
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    model = UNet()
    model.load_state_dict(torch.load(MODEL_PATH, map_location=device))
    model.to(device)
    model.eval()

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    image_paths = sorted(IMAGE_DIR.glob("*"))

    if not image_paths:
        raise FileNotFoundError(f"No images found in: {IMAGE_DIR}")

    saved_count = 0

    with torch.no_grad():
        for image_path in image_paths:
            image = cv2.imread(str(image_path))

            if image is None:
                print(f"Skipping unreadable image: {image_path.name}")
                continue

            image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
            image = cv2.resize(image, (IMAGE_SIZE, IMAGE_SIZE))
            image = image.astype(np.float32) / 255.0
            image = np.transpose(image, (2, 0, 1))
            image_tensor = torch.from_numpy(image).unsqueeze(0).to(device)

            prediction = model(image_tensor)
            probability_map = torch.sigmoid(prediction).squeeze().cpu().numpy()
            binary_mask = (probability_map >= THRESHOLD).astype(np.uint8) * 255

            output_path = OUTPUT_DIR / f"{image_path.stem}.png"
            if cv2.imwrite(str(output_path), binary_mask):
                saved_count += 1
            else:
                print(f"Could not save: {output_path.name}")

    print(f"Improved model predictions saved: {saved_count}")
    print(f"Output folder: {OUTPUT_DIR}")


if __name__ == "__main__":
    main()