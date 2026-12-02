from pathlib import Path

import torch
import torch.nn as nn
from PIL import Image
from torchvision import transforms

# Project paths
BASE_DIR = Path(__file__).resolve().parents[2]
MODEL_PATH = Path(__file__).resolve().parent / "crack_classifier.pth"
UPLOAD_DIR = BASE_DIR / "backend" / "uploads"

IMAGE_SIZE = 64
DEVICE = torch.device("cpu")


# Same model architecture used during training
class CrackCNN(nn.Module):
    def __init__(self, num_classes):
        super().__init__()
        self.features = nn.Sequential(
            nn.Conv2d(3, 16, 3, padding=1),
            nn.ReLU(),
            nn.MaxPool2d(2),
            nn.Conv2d(16, 32, 3, padding=1),
            nn.ReLU(),
            nn.MaxPool2d(2),
            nn.Conv2d(32, 64, 3, padding=1),
            nn.ReLU(),
            nn.AdaptiveAvgPool2d((1, 1)),
        )
        self.classifier = nn.Linear(64, num_classes)

    def forward(self, x):
        return self.classifier(self.features(x).flatten(1))


# Load trained model
checkpoint = torch.load(
    MODEL_PATH, map_location=DEVICE, weights_only=True
)
classes = checkpoint["classes"]
IMAGE_SIZE = checkpoint["image_size"]

model = CrackCNN(len(classes)).to(DEVICE)
model.load_state_dict(checkpoint["model_state_dict"])
model.eval()

# Select an image from backend/uploads
images = sorted(
    p for p in UPLOAD_DIR.iterdir()
    if p.suffix.lower() in [".jpg", ".jpeg", ".png", ".bmp"]
)

if not images:
    raise FileNotFoundError(f"No images found in {UPLOAD_DIR}")

image_path = images[0]

transform = transforms.Compose([
    transforms.Resize((IMAGE_SIZE, IMAGE_SIZE)),
    transforms.ToTensor(),
])

image = Image.open(image_path).convert("RGB")
image_tensor = transform(image).unsqueeze(0)

with torch.no_grad():
    outputs = model(image_tensor)
    probabilities = torch.softmax(outputs, dim=1)[0]

predicted_index = probabilities.argmax().item()

print("Image:", image_path.name)
print("Predicted class:", classes[predicted_index])
print("Class scores:")

for name, score in zip(classes, probabilities.tolist()):
    print(f"{name}: {score * 100:.2f}%")