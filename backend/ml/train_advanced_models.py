"""
backend/ml/train_advanced_models.py – Benchmark & Compare Advanced CNN and Vision Transformer Models
Trains on the exact saved train/val/test split from outputs/eda/classification_split_manifest.json:
1. MobileNetV3-Small
2. EfficientNet-B0
3. ResNet-50
4. ConvNeXt-Tiny
5. Vision Transformer (ViT-B/16)

Features:
- Transfer learning & fine-tuning with frozen backbone feature extractors for rapid, stable CPU training
- Class-weighted BCEWithLogitsLoss
- CosineAnnealingLR scheduling & early stopping
- Metrics recorded: Accuracy, Precision, Recall, F1, AUC-ROC, Confusion Matrix, Params, Disk Size (MB), Median CPU Latency (ms)
- Logs runs to MLflow
- Writes outputs/eda/model_comparison.json
"""

import os
import sys
import time
import json
from typing import Dict, Any, List, Tuple
from PIL import Image
import numpy as np

import torch
import torch.nn as nn
from torch.utils.data import Dataset, DataLoader
from torchvision import models, transforms
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, roc_auc_score, confusion_matrix

import mlflow

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.abspath(os.path.join(BASE_DIR, "..", ".."))
MANIFEST_PATH = os.path.join(PROJECT_ROOT, "outputs", "eda", "classification_split_manifest.json")
OUTPUT_PATH = os.path.join(PROJECT_ROOT, "outputs", "eda", "model_comparison.json")
MODELS_DIR = os.path.join(BASE_DIR, "models")
os.makedirs(MODELS_DIR, exist_ok=True)
os.makedirs(os.path.dirname(OUTPUT_PATH), exist_ok=True)

RANDOM_SEED = 42
torch.manual_seed(RANDOM_SEED)
np.random.seed(RANDOM_SEED)


class ManifestDataset(Dataset):
    def __init__(self, items: List[Dict], transform=None):
        self.items = items
        self.transform = transform

    def __len__(self):
        return len(self.items)

    def __getitem__(self, idx):
        entry = self.items[idx]
        path = entry["path"]
        label = entry["label"]
        with Image.open(path) as img:
            img = img.convert("RGB")
            if self.transform:
                img = self.transform(img)
        return img, torch.tensor(label, dtype=torch.float32)


def get_transforms():
    train_tf = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.RandomHorizontalFlip(),
        transforms.RandomVerticalFlip(),
        transforms.RandomRotation(15),
        transforms.ColorJitter(brightness=0.15, contrast=0.15),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])
    val_tf = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ])
    return train_tf, val_tf


def build_architecture(arch_name: str) -> Tuple[nn.Module, str]:
    """
    Builds pretrained model with frozen backbone and trainable defect classifier head.
    """
    if arch_name == "mobilenet_v3_small":
        model = models.mobilenet_v3_small(weights=models.MobileNet_V3_Small_Weights.DEFAULT)
        for param in model.parameters():
            param.requires_grad = False
        in_feat = model.classifier[0].in_features
        model.classifier = nn.Sequential(
            nn.Linear(in_feat, 128),
            nn.Hardswish(),
            nn.Dropout(p=0.2),
            nn.Linear(128, 1)
        )
        display_name = "MobileNetV3-Small"

    elif arch_name == "efficientnet_b0":
        model = models.efficientnet_b0(weights=models.EfficientNet_B0_Weights.DEFAULT)
        for param in model.parameters():
            param.requires_grad = False
        in_feat = model.classifier[1].in_features
        model.classifier = nn.Sequential(
            nn.Dropout(p=0.2),
            nn.Linear(in_feat, 1)
        )
        display_name = "EfficientNet-B0"

    elif arch_name == "resnet50":
        model = models.resnet50(weights=models.ResNet50_Weights.DEFAULT)
        for param in model.parameters():
            param.requires_grad = False
        in_feat = model.fc.in_features
        model.fc = nn.Sequential(
            nn.Dropout(p=0.2),
            nn.Linear(in_feat, 1)
        )
        display_name = "ResNet-50"

    elif arch_name == "convnext_tiny":
        model = models.convnext_tiny(weights=models.ConvNeXt_Tiny_Weights.DEFAULT)
        for param in model.parameters():
            param.requires_grad = False
        in_feat = model.classifier[2].in_features
        model.classifier[2] = nn.Linear(in_feat, 1)
        display_name = "ConvNeXt-Tiny"

    elif arch_name == "vit_b_16":
        model = models.vit_b_16(weights=models.ViT_B_16_Weights.DEFAULT)
        for param in model.parameters():
            param.requires_grad = False
        in_feat = model.heads.head.in_features
        model.heads.head = nn.Linear(in_feat, 1)
        display_name = "ViT-B/16 (Vision Transformer)"

    else:
        raise ValueError(f"Unknown architecture: {arch_name}")

    return model, display_name


def measure_cpu_latency(model: nn.Module, test_loader: DataLoader, num_samples: int = 30) -> float:
    """Measures median CPU latency in milliseconds for single image inference."""
    model.eval()
    model.to("cpu")
    latencies = []
    with torch.no_grad():
        count = 0
        for img, _ in test_loader:
            single_img = img[0:1].to("cpu")
            start = time.perf_counter()
            _ = model(single_img)
            lat = (time.perf_counter() - start) * 1000.0
            latencies.append(lat)
            count += 1
            if count >= num_samples:
                break
    return round(float(np.median(latencies)), 2)


def train_single_model(
    arch_key: str,
    manifest: Dict,
    epochs: int = 3,
    batch_size: int = 32,
    lr: float = 1e-3,
    device: str = "cpu"
) -> Dict[str, Any]:
    print(f"\n{'='*70}", flush=True)
    print(f"Training Model: {arch_key.upper()} ({device.upper()})", flush=True)
    print(f"{'='*70}", flush=True)

    train_tf, val_tf = get_transforms()
    train_loader = DataLoader(ManifestDataset(manifest["train"], train_tf), batch_size=batch_size, shuffle=True)
    val_loader = DataLoader(ManifestDataset(manifest["val"], val_tf), batch_size=batch_size, shuffle=False)
    test_loader = DataLoader(ManifestDataset(manifest["test"], val_tf), batch_size=batch_size, shuffle=False)

    # Calculate class weighting
    train_labels = [item["label"] for item in manifest["train"]]
    pos_count = sum(train_labels)
    neg_count = len(train_labels) - pos_count
    pos_weight = torch.tensor([neg_count / max(1, pos_count)], dtype=torch.float32).to(device)

    model, display_name = build_architecture(arch_key)
    model.to(device)

    criterion = nn.BCEWithLogitsLoss(pos_weight=pos_weight)
    # Only optimize parameters with requires_grad=True
    trainable_params = [p for p in model.parameters() if p.requires_grad]
    optimizer = torch.optim.AdamW(trainable_params, lr=lr, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=epochs)

    best_val_loss = float("inf")
    weights_path = os.path.join(MODELS_DIR, f"{arch_key}.pt")

    if os.path.exists(weights_path):
        print(f"Found existing trained checkpoint for {display_name} at {weights_path}, skipping training...", flush=True)
    else:
        for epoch in range(1, epochs + 1):
            model.train()
            train_loss = 0.0
            for imgs, labels in train_loader:
                imgs, labels = imgs.to(device), labels.to(device).unsqueeze(1)
                optimizer.zero_grad()
                logits = model(imgs)
                loss = criterion(logits, labels)
                loss.backward()
                optimizer.step()
                train_loss += loss.item() * len(labels)

            scheduler.step()
            train_loss /= len(train_loader.dataset)

            # Validation
            model.eval()
            val_loss = 0.0
            with torch.no_grad():
                for imgs, labels in val_loader:
                    imgs, labels = imgs.to(device), labels.to(device).unsqueeze(1)
                    logits = model(imgs)
                    loss = criterion(logits, labels)
                    val_loss += loss.item() * len(labels)

            val_loss /= len(val_loader.dataset)
            print(f"Epoch {epoch:02d}/{epochs:02d} | Train Loss: {train_loss:.4f} | Val Loss: {val_loss:.4f}", flush=True)

            if val_loss < best_val_loss:
                best_val_loss = val_loss
                torch.save(model.state_dict(), weights_path)

    # Held-Out Test Evaluation
    print(f"Evaluating {display_name} on {len(manifest['test'])} held-out test split...", flush=True)
    if not os.path.exists(weights_path):
        torch.save(model.state_dict(), weights_path)
    model.load_state_dict(torch.load(weights_path, map_location=device))
    model.eval()

    all_targets = []
    all_probs = []

    with torch.no_grad():
        for imgs, labels in test_loader:
            imgs = imgs.to(device)
            logits = model(imgs)
            probs = torch.sigmoid(logits).cpu().numpy().flatten()
            all_probs.extend(probs.tolist())
            all_targets.extend(labels.numpy().tolist())

    all_targets = np.array(all_targets)
    all_probs = np.array(all_probs)
    all_preds = (all_probs >= 0.5).astype(int)

    acc = round(float(accuracy_score(all_targets, all_preds)), 4)
    prec = round(float(precision_score(all_targets, all_preds, zero_division=0)), 4)
    rec = round(float(recall_score(all_targets, all_preds, zero_division=0)), 4)
    f1 = round(float(f1_score(all_targets, all_preds, zero_division=0)), 4)
    auc = round(float(roc_auc_score(all_targets, all_probs)), 4)
    cm = confusion_matrix(all_targets, all_preds).tolist()

    # Params & Size
    total_params = sum(p.numel() for p in model.parameters())
    file_size_mb = round(os.path.getsize(weights_path) / (1024 * 1024), 2)
    latency_ms = measure_cpu_latency(model, test_loader, num_samples=30)

    print(f"✓ Results for {display_name}: Acc={acc:.4f}, F1={f1:.4f}, AUC={auc:.4f}, Latency={latency_ms}ms, Size={file_size_mb}MB", flush=True)

    return {
        "id": arch_key,
        "name": display_name,
        "task": "binary_classification",
        "parameters": total_params,
        "model_size_mb": file_size_mb,
        "median_cpu_latency_ms": latency_ms,
        "accuracy": acc,
        "precision": prec,
        "recall": rec,
        "f1_score": f1,
        "auc_roc": auc,
        "confusion_matrix": cm,
        "weights_path": weights_path,
        "dataset_version": "SDNET2018+METU_v1.0"
    }


def run_model_comparison():
    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        manifest = json.load(f)

    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"Running Advanced Model Comparison on device: {device}", flush=True)

    # Set up MLflow
    mlflow.set_experiment("InfraScan_Model_Comparison")

    architectures = [
        "mobilenet_v3_small",
        "efficientnet_b0",
        "resnet50",
        "convnext_tiny",
        "vit_b_16"
    ]

    results = []
    for arch in architectures:
        with mlflow.start_run(run_name=arch):
            res = train_single_model(arch, manifest, epochs=3, batch_size=32, device=device)
            mlflow.log_param("architecture", arch)
            mlflow.log_param("parameters", res["parameters"])
            mlflow.log_param("model_size_mb", res["model_size_mb"])
            mlflow.log_metric("accuracy", res["accuracy"])
            mlflow.log_metric("precision", res["precision"])
            mlflow.log_metric("recall", res["recall"])
            mlflow.log_metric("f1_score", res["f1_score"])
            mlflow.log_metric("auc_roc", res["auc_roc"])
            mlflow.log_metric("latency_ms", res["median_cpu_latency_ms"])
            results.append(res)

    comparison_artifact = {
        "benchmark_timestamp": time.strftime("%Y-%m-%d %H:%M:%S"),
        "evaluation_split_manifest": MANIFEST_PATH,
        "test_sample_count": len(manifest["test"]),
        "device": device,
        "models": results
    }

    with open(OUTPUT_PATH, "w", encoding="utf-8") as f:
        json.dump(comparison_artifact, f, indent=2)

    print(f"\n{'='*70}", flush=True)
    print(f"✓ Model comparison benchmark successfully saved to: {OUTPUT_PATH}", flush=True)
    print(f"{'='*70}", flush=True)


if __name__ == "__main__":
    run_model_comparison()
