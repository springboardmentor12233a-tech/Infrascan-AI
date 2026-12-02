from pathlib import Path
import random

import torch
import torch.nn as nn
from torch.utils.data import DataLoader, Subset
from torchvision import datasets, transforms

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
MODEL_PATH = BASE_DIR / "crack_classifier.pth"

DATA_DIR = (
    Path.home()
    / "Downloads"
    / "DATA_Maguire_20180517_ALL"
    / "DATA_Maguire_20180517_ALL"
    / "SDNET2018"
    / "D"
)

DEVICE = torch.device("cpu")
random.seed(42)

# Load dataset
transform = transforms.Compose([
    transforms.Resize((64, 64)),
    transforms.ToTensor(),
])

dataset = datasets.ImageFolder(DATA_DIR, transform=transform)

# Select a reproducible sample from each class
class_indices = {label: [] for label in range(len(dataset.classes))}
for index, (_, label) in enumerate(dataset.samples):
    class_indices[label].append(index)

selected = []
for label, indices in class_indices.items():
    random.shuffle(indices)
    selected.extend(indices[:300])

random.shuffle(selected)

# Use a separate evaluation sample from the selected images.
# Note: this is a sample-based check, not a fully independent test set.
split = int(0.8 * len(selected))
eval_indices = selected[split:]
eval_set = Subset(dataset, eval_indices)
eval_loader = DataLoader(
    eval_set,
    batch_size=32,
    shuffle=False,
    num_workers=0,
)

# Define the same CNN architecture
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
    MODEL_PATH,
    map_location=DEVICE,
    weights_only=True,
)

classes = checkpoint["classes"]
model = CrackCNN(len(classes)).to(DEVICE)
model.load_state_dict(checkpoint["model_state_dict"])
model.eval()

# Evaluate
y_true = []
y_pred = []

with torch.no_grad():
    for images, labels in eval_loader:
        outputs = model(images.to(DEVICE))
        predictions = outputs.argmax(dim=1).cpu().tolist()
        y_pred.extend(predictions)
        y_true.extend(labels.tolist())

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