from pathlib import Path

import torch
import torch.nn as nn

# Find the saved model
MODEL_PATH = Path(__file__).resolve().parent / "crack_classifier.pth"

# Use CPU for testing
device = torch.device("cpu")

# Define the same model architecture used during training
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


# Load the saved model
if not MODEL_PATH.exists():
    raise FileNotFoundError(f"Model file not found: {MODEL_PATH}")

checkpoint = torch.load(
    MODEL_PATH,
    map_location=device,
    weights_only=True
)

classes = checkpoint["classes"]
image_size = checkpoint["image_size"]

model = CrackCNN(len(classes)).to(device)
model.load_state_dict(checkpoint["model_state_dict"])
model.eval()

# Check that the model can make a prediction
test_image = torch.rand(1, 3, image_size, image_size)

with torch.no_grad():
    outputs = model(test_image)
    prediction = outputs.argmax(dim=1).item()

print("Model loaded successfully!")
print("Classes:", classes)
print("Test prediction:", classes[prediction])
print("Model file:", MODEL_PATH)



from pathlib import Path
from PIL import Image
from torchvision import transforms

# Find one real image from the dataset
DATA_DIR = (
    Path.home()
    / "Downloads"
    / "DATA_Maguire_20180517_ALL"
    / "DATA_Maguire_20180517_ALL"
    / "SDNET2018"
    / "D"
)

image_files = list((DATA_DIR / "CD").glob("*.jpg"))
if not image_files:
    image_files = list((DATA_DIR / "CD").glob("*.JPG"))

if not image_files:
    raise FileNotFoundError("No JPG images found in the CD folder.")

image_path = image_files[0]

transform = transforms.Compose([
    transforms.Resize((image_size, image_size)),
    transforms.ToTensor(),
])

image = Image.open(image_path).convert("RGB")
image_tensor = transform(image).unsqueeze(0)

with torch.no_grad():
    output = model(image_tensor)
    predicted_index = output.argmax(dim=1).item()

print("Real image:", image_path.name)
print("Actual class: CD")
print("Predicted class:", classes[predicted_index])