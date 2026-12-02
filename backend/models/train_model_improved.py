
from pathlib import Path
import random
import copy

import torch
import torch.nn as nn
from torch.utils.data import DataLoader
from torchvision import datasets, transforms

from sklearn.metrics import (
    accuracy_score,
    f1_score,
    classification_report,
    confusion_matrix,
)

# ---------------- Configuration ----------------

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR.parent.parent / "dataset" / "split_data"

# Save separately. Do not overwrite the existing model.
OUTPUT_PATH = BASE_DIR / "crack_classifier_6class_224.pth"

SEED = 42
IMAGE_SIZE = 224
BATCH_SIZE = 16
EPOCHS = 25
LEARNING_RATE = 0.0005

DEVICE = torch.device("cpu")

random.seed(SEED)
torch.manual_seed(SEED)

# ---------------- Image Transforms ----------------

train_transform = transforms.Compose([
    transforms.Resize((IMAGE_SIZE, IMAGE_SIZE)),
    transforms.RandomHorizontalFlip(),
    transforms.RandomVerticalFlip(),
    transforms.RandomRotation(15),
    transforms.ColorJitter(
        brightness=0.15,
        contrast=0.20,
    ),
    transforms.ToTensor(),
])

eval_transform = transforms.Compose([
    transforms.Resize((IMAGE_SIZE, IMAGE_SIZE)),
    transforms.ToTensor(),
])

# ---------------- Dataset Loading ----------------

train_data = datasets.ImageFolder(
    DATA_DIR / "train",
    transform=train_transform,
)

val_data = datasets.ImageFolder(
    DATA_DIR / "val",
    transform=eval_transform,
)

test_data = datasets.ImageFolder(
    DATA_DIR / "test",
    transform=eval_transform,
)

classes = train_data.classes

if len(classes) != 6:
    raise ValueError(f"Expected 6 classes, found: {classes}")

if val_data.classes != classes or test_data.classes != classes:
    raise ValueError("Dataset class mismatch.")

train_loader = DataLoader(
    train_data,
    batch_size=BATCH_SIZE,
    shuffle=True,
    num_workers=0,
)

val_loader = DataLoader(
    val_data,
    batch_size=BATCH_SIZE,
    shuffle=False,
    num_workers=0,
)

test_loader = DataLoader(
    test_data,
    batch_size=BATCH_SIZE,
    shuffle=False,
    num_workers=0,
)

# ---------------- Improved CNN ----------------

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


# ---------------- Training Setup ----------------

model = ImprovedCrackCNN(len(classes)).to(DEVICE)

criterion = nn.CrossEntropyLoss()

optimizer = torch.optim.AdamW(
    model.parameters(),
    lr=LEARNING_RATE,
    weight_decay=1e-4,
)

scheduler = torch.optim.lr_scheduler.ReduceLROnPlateau(
    optimizer,
    mode="max",
    factor=0.5,
    patience=3,
)

best_f1 = -1.0
best_state = None

print("\nClasses:", classes)
print("Training images:", len(train_data))
print("Validation images:", len(val_data))
print("Test images:", len(test_data))
print("Image size:", IMAGE_SIZE)
print("Batch size:", BATCH_SIZE)
print("Device:", DEVICE)

# ---------------- Training Loop ----------------

for epoch in range(EPOCHS):

    model.train()
    total_loss = 0.0

    for images, labels in train_loader:

        images = images.to(DEVICE)
        labels = labels.to(DEVICE)

        optimizer.zero_grad()

        outputs = model(images)
        loss = criterion(outputs, labels)

        loss.backward()
        optimizer.step()

        total_loss += loss.item()

    # Validation
    model.eval()

    y_true = []
    y_pred = []

    with torch.no_grad():

        for images, labels in val_loader:

            outputs = model(images.to(DEVICE))
            predictions = outputs.argmax(dim=1)

            y_true.extend(labels.tolist())
            y_pred.extend(predictions.tolist())

    val_accuracy = accuracy_score(y_true, y_pred)

    val_f1 = f1_score(
        y_true,
        y_pred,
        average="macro",
        zero_division=0,
    )

    scheduler.step(val_f1)

    print(
        f"Epoch {epoch + 1}/{EPOCHS} | "
        f"Loss: {total_loss / len(train_loader):.4f} | "
        f"Val Accuracy: {val_accuracy * 100:.2f}% | "
        f"Macro F1: {val_f1:.4f}",
        flush=True,
    )

    # Save best validation model
    if val_f1 > best_f1:

        best_f1 = val_f1
        best_state = copy.deepcopy(model.state_dict())

        torch.save(
            {
                "model_state_dict": best_state,
                "classes": classes,
                "image_size": IMAGE_SIZE,
                "best_validation_f1": best_f1,
                "seed": SEED,
            },
            OUTPUT_PATH,
        )

        print("Best checkpoint saved.", flush=True)


if best_state is None:
    raise RuntimeError("Training failed.")

# ---------------- Final Test Evaluation ----------------

model.load_state_dict(best_state)
model.eval()

y_true = []
y_pred = []

with torch.no_grad():

    for images, labels in test_loader:

        outputs = model(images.to(DEVICE))
        predictions = outputs.argmax(dim=1)

        y_true.extend(labels.tolist())
        y_pred.extend(predictions.tolist())

test_accuracy = accuracy_score(y_true, y_pred)

print("\n========== FINAL TEST RESULTS ==========")

print(
    "Test Accuracy:",
    f"{test_accuracy * 100:.2f}%"
)

print("\nClassification Report:")

print(
    classification_report(
        y_true,
        y_pred,
        target_names=classes,
        zero_division=0,
    )
)

print("\nConfusion Matrix:")

print(confusion_matrix(y_true, y_pred))

print("\nBest Validation F1:", best_f1)
print("Saved checkpoint:", OUTPUT_PATH)
