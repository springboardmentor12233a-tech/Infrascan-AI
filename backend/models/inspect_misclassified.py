
from pathlib import Path
import csv
import torch
import torch.nn as nn
from torch.utils.data import DataLoader
from torchvision import datasets, transforms
from PIL import Image
import shutil

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR.parent.parent / "dataset" / "split_data"
MODEL_PATH = BASE_DIR / "crack_classifier_6class.pth"
OUTPUT_DIR = BASE_DIR / "misclassified_images"

class ImprovedCrackCNN(nn.Module):
    def __init__(self, num_classes):
        super().__init__()
        self.features = nn.Sequential(
            nn.Conv2d(3, 32, 3, padding=1),
            nn.BatchNorm2d(32),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2),
            nn.Conv2d(32, 64, 3, padding=1),
            nn.BatchNorm2d(64),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2),
            nn.Conv2d(64, 128, 3, padding=1),
            nn.BatchNorm2d(128),
            nn.ReLU(inplace=True),
            nn.MaxPool2d(2),
            nn.Conv2d(128, 256, 3, padding=1),
            nn.BatchNorm2d(256),
            nn.ReLU(inplace=True),
            nn.AdaptiveAvgPool2d((1, 1)),
        )
        self.classifier = nn.Sequential(
            nn.Flatten(),
            nn.Dropout(0.4),
            nn.Linear(256, num_classes),
        )

    def forward(self, x):
        return self.classifier(self.features(x))


checkpoint = torch.load(
    MODEL_PATH, map_location="cpu", weights_only=True
)
classes = checkpoint["classes"]
size = checkpoint["image_size"]

dataset = datasets.ImageFolder(
    DATA_DIR / "test",
    transform=transforms.Compose([
        transforms.Resize((size, size)),
        transforms.ToTensor(),
    ])
)

loader = DataLoader(
    dataset, batch_size=32, shuffle=False, num_workers=0
)

model = ImprovedCrackCNN(len(classes))
model.load_state_dict(checkpoint["model_state_dict"])
model.eval()

OUTPUT_DIR.mkdir(exist_ok=True)
rows = []
count = 0

with torch.no_grad():
    for images, labels in loader:
        predictions = model(images).argmax(1)

        for actual, predicted in zip(labels.tolist(), predictions.tolist()):
            if actual == predicted:
                continue

            source = Path(dataset.samples[count][0])
            actual_name = classes[actual]
            predicted_name = classes[predicted]

            folder = OUTPUT_DIR / f"{actual_name}_to_{predicted_name}"
            folder.mkdir(parents=True, exist_ok=True)

            destination = folder / source.name
            shutil.copy2(source, destination)

            rows.append({
                "image": str(source),
                "actual": actual_name,
                "predicted": predicted_name,
            })

        count += len(labels)

csv_path = OUTPUT_DIR / "misclassified_report.csv"

with csv_path.open("w", newline="", encoding="utf-8") as f:
    writer = csv.DictWriter(
        f, fieldnames=["image", "actual", "predicted"]
    )
    writer.writeheader()
    writer.writerows(rows)

print("Total misclassified:", len(rows))
print("Report:", csv_path)
print("Images saved in:", OUTPUT_DIR)

for pair in ["D_CD_to_D_UD", "P_CP_to_P_UP", "W_CW_to_W_UW"]:
    folder = OUTPUT_DIR / pair
    total = len(list(folder.glob("*"))) if folder.exists() else 0
    print(pair, ":", total)
