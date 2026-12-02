from pathlib import Path
import random

import torch
import torch.nn as nn
from torch.utils.data import DataLoader, Subset
from torchvision import datasets, transforms

# Dataset location
DATA_DIR = (
    Path.home()
    / "Downloads"
    / "DATA_Maguire_20180517_ALL"
    / "DATA_Maguire_20180517_ALL"
    / "SDNET2018"
    / "D"
)

# Reproducibility and CPU-friendly settings
random.seed(42)
torch.manual_seed(42)
DEVICE = torch.device("cpu")
IMAGE_SIZE = 64
BATCH_SIZE = 32
SAMPLES_PER_CLASS = 300
EPOCHS = 3

if not (DATA_DIR / "CD").is_dir() or not (DATA_DIR / "UD").is_dir():
    raise FileNotFoundError(f"Expected CD and UD folders inside: {DATA_DIR}")

transform = transforms.Compose([
    transforms.Resize((IMAGE_SIZE, IMAGE_SIZE)),
    transforms.ToTensor(),
])

dataset = datasets.ImageFolder(DATA_DIR, transform=transform)

# Select a balanced, small sample from both classes.
class_indices = {label: [] for label in range(len(dataset.classes))}
for index, (_, label) in enumerate(dataset.samples):
    class_indices[label].append(index)

selected = []
for label, indices in class_indices.items():
    random.shuffle(indices)
    selected.extend(indices[:SAMPLES_PER_CLASS])

random.shuffle(selected)
split = int(0.8 * len(selected))
train_set = Subset(dataset, selected[:split])
val_set = Subset(dataset, selected[split:])

train_loader = DataLoader(train_set, batch_size=BATCH_SIZE, shuffle=True, num_workers=0)
val_loader = DataLoader(val_set, batch_size=BATCH_SIZE, shuffle=False, num_workers=0)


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


model = CrackCNN(len(dataset.classes)).to(DEVICE)
criterion = nn.CrossEntropyLoss()
optimizer = torch.optim.Adam(model.parameters(), lr=0.001)

print("Classes:", dataset.classes)
print("Training images:", len(train_set))
print("Validation images:", len(val_set))

for epoch in range(EPOCHS):
    model.train()
    total_loss = 0.0

    for images, labels in train_loader:
        images, labels = images.to(DEVICE), labels.to(DEVICE)
        optimizer.zero_grad()
        outputs = model(images)
        loss = criterion(outputs, labels)
        loss.backward()
        optimizer.step()
        total_loss += loss.item()

    model.eval()
    correct = 0
    total = 0

    with torch.no_grad():
        for images, labels in val_loader:
            outputs = model(images.to(DEVICE))
            predictions = outputs.argmax(dim=1)
            correct += (predictions == labels.to(DEVICE)).sum().item()
            total += labels.size(0)

    accuracy = 100 * correct / max(total, 1)
    print(
        f"Epoch {epoch + 1}/{EPOCHS} | "
        f"Loss: {total_loss / len(train_loader):.4f} | "
        f"Validation accuracy: {accuracy:.2f}%"
    )

# Save the model and class names.
output_path = Path(__file__).resolve().parent / "crack_classifier.pth"
torch.save(
    {
        "model_state_dict": model.state_dict(),
        "classes": dataset.classes,
        "image_size": IMAGE_SIZE,
    },
    output_path,
)

print(f"Training complete. Model saved to: {output_path}")