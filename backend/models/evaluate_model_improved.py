
from pathlib import Path
import random

import torch
import torch.nn as nn
from torch.utils.data import DataLoader, Subset
from torchvision import datasets, transforms
from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix,
    classification_report,
)

# Paths
BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "crack_classifier_improved.pth"

DATA_DIR = (
    Path.home()
    / "Downloads"
    / "DATA_Maguire_20180517_ALL"
    / "DATA_Maguire_20180517_ALL"
    / "SDNET2018"
    / "D"
)

SEED = 42
DEVICE = torch.device("cpu")
IMAGE_SIZE = 128
SAMPLES_PER_CLASS = 2025

random.seed(SEED)

# Load dataset
transform = transforms.Compose([
    transforms.Resize((IMAGE_SIZE, IMAGE_SIZE)),
    transforms.ToTensor(),
])

dataset = datasets.ImageFolder(DATA_DIR, transform=transform)
classes = dataset.classes

# Recreate the exact balanced sample and split used during training
class_indices = {label: [] for label in range(len(classes))}

for index, (_, label) in enumerate(dataset.samples):
    class_indices[label].append(index)

selected = []

for label, indices in class_indices.items():
    random.shuffle(indices)
    selected.extend(indices[:SAMPLES_PER_CLASS])

random.shuffle(selected)

labels = [dataset.samples[index][1] for index in selected]

_, val_indices = train_test_split(
    selected,
    test_size=0.20,
    random_state=SEED,
    stratify=labels,
)

val_set = Subset(dataset, val_indices)

val_loader = DataLoader(
    val_set,
    batch_size=32,
    shuffle=False,
    num_workers=0,
)

# Improved CNN architecture (must match training)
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


# Load saved model
checkpoint = torch.load(
    MODEL_PATH,
    map_location=DEVICE,
    weights_only=True,
)

classes = checkpoint["classes"]
model = ImprovedCrackCNN(len(classes)).to(DEVICE)
model.load_state_dict(checkpoint["model_state_dict"])
model.eval()

# Evaluate
y_true = []
y_pred = []

with torch.no_grad():
    for images, labels_batch in val_loader:
        outputs = model(images.to(DEVICE))
        predictions = outputs.argmax(dim=1)

        y_true.extend(labels_batch.tolist())
        y_pred.extend(predictions.cpu().tolist())

print("Classes:", classes)
print("Evaluation images:", len(y_true))
print(f"Accuracy:  {accuracy_score(y_true, y_pred) * 100:.2f}%")
print(f"Precision: {precision_score(y_true, y_pred, average='macro', zero_division=0):.4f}")
print(f"Recall:    {recall_score(y_true, y_pred, average='macro', zero_division=0):.4f}")
print(f"F1-score:  {f1_score(y_true, y_pred, average='macro', zero_division=0):.4f}")

print("\nConfusion matrix:")
print(confusion_matrix(y_true, y_pred, labels=list(range(len(classes)))))

print("\nClassification report:")
print(classification_report(
    y_true,
    y_pred,
    labels=list(range(len(classes))),
    target_names=classes,
    zero_division=0,
))

