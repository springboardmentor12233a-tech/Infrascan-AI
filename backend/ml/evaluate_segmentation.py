"""
backend/ml/evaluate_segmentation.py – Segmentation Benchmark Evaluation
Evaluates crack segmentation models against ground-truth masks on the held-out test split.
Compares:
1. Morphological / Computer Vision Baseline (Adaptive threshold + morphological filters)
2. Deep Learning U-Net (ONNX / PyTorch)
Metrics computed:
- Dice Similarity Coefficient
- Intersection over Union (IoU)
- Pixel Accuracy
- Precision & Recall
- Boundary F1-Score (boundary alignment within 2px tolerance)
Outputs results to: outputs/eda/segmentation_evaluation.json
"""

import os
import json
import numpy as np
import scipy.io
import cv2
from PIL import Image
import torch
import torchvision.transforms.functional as TF

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
DATASET_DIR = os.path.join(PROJECT_ROOT, "backend", "ml", "dataset", "cfd")
MODELS_DIR = os.path.join(PROJECT_ROOT, "backend", "ml", "models")
OUTPUTS_DIR = os.path.join(PROJECT_ROOT, "outputs", "eda")
SPLIT_MANIFEST = os.path.join(OUTPUTS_DIR, "segmentation_split_manifest.json")
UNET_ONNX_PATH = os.path.join(MODELS_DIR, "unet_crack_seg.onnx")
UNET_PT_PATH = os.path.join(MODELS_DIR, "unet_crack_seg.pt")

from app.services.segmentation import segment_crack
from ml.train_unet import UNet


def compute_boundary_f1(pred_mask: np.ndarray, gt_mask: np.ndarray, theta: int = 2) -> float:
    """
    Computes boundary F1 score between predicted mask and ground truth mask.
    theta: pixel distance tolerance for boundary matching.
    """
    pred_bin = (pred_mask > 0).astype(np.uint8)
    gt_bin = (gt_mask > 0).astype(np.uint8)

    # Empty cases
    if np.sum(gt_bin) == 0 and np.sum(pred_bin) == 0:
        return 1.0
    if np.sum(gt_bin) == 0 or np.sum(pred_bin) == 0:
        return 0.0

    # Extract 1-pixel boundaries using morphological gradient
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3))
    pred_boundary = cv2.morphologyEx(pred_bin, cv2.MORPH_GRADIENT, kernel)
    gt_boundary = cv2.morphologyEx(gt_bin, cv2.MORPH_GRADIENT, kernel)

    # Distance transforms
    dist_pred = cv2.distanceTransform(1 - pred_boundary, cv2.DIST_L2, 3)
    dist_gt = cv2.distanceTransform(1 - gt_boundary, cv2.DIST_L2, 3)

    # Precision: fraction of pred boundary pixels within theta of gt boundary
    pred_pts = pred_boundary > 0
    gt_pts = gt_boundary > 0

    if np.sum(pred_pts) == 0:
        return 0.0
    precision = np.sum(dist_gt[pred_pts] <= theta) / np.sum(pred_pts)

    # Recall: fraction of gt boundary pixels within theta of pred boundary
    if np.sum(gt_pts) == 0:
        return 0.0
    recall = np.sum(dist_pred[gt_pts] <= theta) / np.sum(gt_pts)

    if precision + recall < 1e-6:
        return 0.0
    bf1 = (2.0 * precision * recall) / (precision + recall)
    return float(bf1)


def evaluate_sample(pred_binary: np.ndarray, gt_binary: np.ndarray):
    """Calculates Dice, IoU, Pixel Accuracy, Precision, Recall, and Boundary F1."""
    pred = (pred_binary > 0).astype(np.uint8)
    gt = (gt_binary > 0).astype(np.uint8)

    tp = int(np.sum((pred == 1) & (gt == 1)))
    fp = int(np.sum((pred == 1) & (gt == 0)))
    fn = int(np.sum((pred == 0) & (gt == 1)))
    tn = int(np.sum((pred == 0) & (gt == 0)))
    total_pixels = pred.size

    intersection = tp
    union = tp + fp + fn

    dice = (2.0 * intersection) / (2.0 * intersection + fp + fn + 1e-6)
    iou = intersection / (union + 1e-6)
    pixel_acc = (tp + tn) / (total_pixels + 1e-6)
    precision = tp / (tp + fp + 1e-6)
    recall = tp / (tp + fn + 1e-6)
    bf1 = compute_boundary_f1(pred, gt, theta=2)

    return {
        "dice": float(dice),
        "iou": float(iou),
        "pixel_accuracy": float(pixel_acc),
        "precision": float(precision),
        "recall": float(recall),
        "boundary_f1": float(bf1),
    }


def run_segmentation_evaluation():
    print("=" * 70)
    print("       INFRASCAN AI: GROUND-TRUTH SEGMENTATION BENCHMARK       ")
    print("=" * 70)

    if not os.path.exists(SPLIT_MANIFEST):
        print("Split manifest missing. Generating dataset split...")
        from ml.train_unet import prepare_splits
        prepare_splits(DATASET_DIR)

    with open(SPLIT_MANIFEST, "r") as f:
        splits = json.load(f)

    test_filenames = splits.get("test", [])
    print(f"Loaded held-out test split: {len(test_filenames)} images")

    # Load U-Net model
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    unet_model = UNet(in_channels=3, out_channels=1).to(device)
    has_unet = False
    if os.path.exists(UNET_PT_PATH):
        unet_model.load_state_dict(torch.load(UNET_PT_PATH, map_location=device))
        unet_model.eval()
        has_unet = True
        print(f"Loaded trained U-Net checkpoint from {UNET_PT_PATH}")
    else:
        print(f"Warning: U-Net checkpoint not found at {UNET_PT_PATH}. Please run train_unet.py first.")

    morph_metrics = []
    unet_metrics = []

    for fname in test_filenames:
        base = os.path.splitext(fname)[0]
        img_path = None
        for ext in [".jpg", ".png", ".bmp"]:
            cand = os.path.join(DATASET_DIR, "image", base + ext)
            if os.path.exists(cand):
                img_path = cand
                break

        mat_path = os.path.join(DATASET_DIR, "groundTruth", base + ".mat")
        if not img_path or not os.path.exists(mat_path):
            continue

        # Load ground truth
        mat = scipy.io.loadmat(mat_path)
        seg = mat["groundTruth"][0][0]["Segmentation"]
        gt_mask = (seg == 2).astype(np.uint8)  # Original image resolution (320x480)

        with open(img_path, "rb") as f:
            content = f.read()

        # ── 1. Evaluate Morphological Baseline ──
        morph_mask_full, _ = segment_crack(content, has_crack=True)
        # Ensure shape matches
        if morph_mask_full.shape != gt_mask.shape:
            morph_mask_full = cv2.resize(morph_mask_full, (gt_mask.shape[1], gt_mask.shape[0]), interpolation=cv2.INTER_NEAREST)
        morph_score = evaluate_sample((morph_mask_full > 0).astype(np.uint8), gt_mask)
        morph_metrics.append(morph_score)

        # ── 2. Evaluate U-Net ──
        if has_unet:
            pil_img = Image.open(img_path).convert("RGB")
            orig_w, orig_h = pil_img.size
            img_resized = pil_img.resize((256, 256), Image.BILINEAR)
            img_tensor = TF.to_tensor(img_resized).unsqueeze(0).to(device)

            with torch.no_grad():
                logits = unet_model(img_tensor)
                probs = torch.sigmoid(logits).squeeze().cpu().numpy()

            unet_mask_256 = (probs > 0.5).astype(np.uint8)
            unet_mask_orig = cv2.resize(unet_mask_256, (orig_w, orig_h), interpolation=cv2.INTER_NEAREST)
            unet_score = evaluate_sample(unet_mask_orig, gt_mask)
            unet_metrics.append(unet_score)

    def aggregate(scores_list):
        if not scores_list:
            return {}
        keys = ["dice", "iou", "pixel_accuracy", "precision", "recall", "boundary_f1"]
        return {k: round(float(np.mean([s[k] for s in scores_list])), 4) for k in keys}

    agg_morph = aggregate(morph_metrics)
    agg_unet = aggregate(unet_metrics) if has_unet else "Not evaluated"

    results = {
        "benchmark_dataset": "CrackForest (CFD) Held-Out Ground Truth",
        "split_manifest": "outputs/eda/segmentation_split_manifest.json",
        "total_test_images": len(morph_metrics),
        "models": {
            "morphological_baseline": {
                "description": "Adaptive Thresholding + Morphological Filters & Skeletonization",
                "metrics": agg_morph
            },
            "unet_deep_learning": {
                "description": "U-Net with Res-Skip Encoder-Decoder, Trained with BCE+Dice Loss",
                "checkpoint": "backend/ml/models/unet_crack_seg.onnx",
                "metrics": agg_unet
            }
        }
    }

    out_file = os.path.join(OUTPUTS_DIR, "segmentation_evaluation.json")
    with open(out_file, "w") as f:
        json.dump(results, f, indent=2)

    print("\n" + "=" * 70)
    print("                  BENCHMARK EVALUATION RESULTS                 ")
    print("=" * 70)
    print("Morphological Baseline Metrics:")
    for k, v in agg_morph.items():
        print(f"  • {k.upper():16s}: {v}")
    if has_unet:
        print("\nU-Net Deep Learning Metrics:")
        for k, v in agg_unet.items():
            print(f"  • {k.upper():16s}: {v}")
    print(f"\nSaved formal evaluation results to: {out_file}")
    return results


if __name__ == "__main__":
    run_segmentation_evaluation()
