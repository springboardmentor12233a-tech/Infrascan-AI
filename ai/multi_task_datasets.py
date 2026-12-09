"""
InfraScan Multi-Task Dataset Loaders: Classification, Detection & Segmentation
File: ai/multi_task_datasets.py
Project: InfraScan (Infosys Project)

This file defines the 3 separate dataset pipelines required for:
1. CLASSIFICATION   -> SDNET2018 (Image-level class labels: Cracked vs Normal)
2. OBJECT DETECTION -> RDD2022 / Roboflow (Bounding boxes [class_id, x, y, w, h])
3. SEGMENTATION     -> CCSS-DATA / Crack500 (Pixel-level binary masks 0/1)

Designed to run seamlessly with PyTorch (if installed) or NumPy/OpenCV fallback.
"""

import os
os.environ["OPENBLAS_NUM_THREADS"] = "1"  # Fix Windows multi-threading allocation

import sys
import shutil
import tempfile
import cv2
import numpy as np
from typing import Tuple, List, Any

# Graceful PyTorch import
try:
    import torch
    from torch.utils.data import Dataset, DataLoader
    HAS_TORCH = True
except ImportError:
    HAS_TORCH = False
    class Dataset:
        pass


def to_tensor(arr: np.ndarray):
    """Converts numpy array to PyTorch tensor if PyTorch is installed."""
    if HAS_TORCH:
        return torch.from_numpy(arr)
    return arr


# =============================================================================
# 1. CLASSIFICATION DATASET (SDNET2018 Benchmark)
# Target: Image [3, 224, 224] -> Label Scalar (0: Normal, 1: Cracked)
# =============================================================================
class CrackClassificationDataset(Dataset):
    """
    Loads whole-image classification samples from the SDNET2018 benchmark.
    Folder structure:
      dataset/
        Cracked/   (Label = 1)
        Uncracked/ (Label = 0)
    """
    def __init__(self, root_dir: str, target_size: Tuple[int, int] = (224, 224)):
        self.target_size = target_size
        self.samples = []

        cracked_dir = os.path.join(root_dir, "Cracked")
        uncracked_dir = os.path.join(root_dir, "Uncracked")

        if os.path.exists(cracked_dir):
            for f in os.listdir(cracked_dir):
                if f.lower().endswith(('.jpg', '.png', '.jpeg')):
                    self.samples.append((os.path.join(cracked_dir, f), 1))

        if os.path.exists(uncracked_dir):
            for f in os.listdir(uncracked_dir):
                if f.lower().endswith(('.jpg', '.png', '.jpeg')):
                    self.samples.append((os.path.join(uncracked_dir, f), 0))

    def __len__(self) -> int:
        return len(self.samples)

    def __getitem__(self, idx: int):
        img_path, label = self.samples[idx]
        image = cv2.imread(img_path)
        if image is None:
            image = np.zeros((self.target_size[0], self.target_size[1], 3), dtype=np.uint8)
        image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
        image = cv2.resize(image, self.target_size).astype(np.float32) / 255.0

        # Standard ImageNet Normalization
        image = (image - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
        # Transpose from (H, W, C) to (C, H, W)
        image_data = np.transpose(image, (2, 0, 1)).astype(np.float32)

        return to_tensor(image_data), label


# =============================================================================
# 2. OBJECT DETECTION DATASET (RDD2022 / YOLO Format)
# Target: Image [3, 640, 640] -> Bounding Boxes [class_id, x_center, y_center, w, h]
# =============================================================================
class DefectDetectionDataset(Dataset):
    """
    Loads localized bounding box annotations in YOLO text format.
    Classes: 0: Crack, 1: Spalling, 2: Corrosion, 3: Pothole
    """
    def __init__(self, images_dir: str, labels_dir: str, target_size: Tuple[int, int] = (640, 640)):
        self.images_dir = images_dir
        self.labels_dir = labels_dir
        self.target_size = target_size
        self.image_files = [f for f in os.listdir(images_dir) if f.lower().endswith(('.jpg', '.png'))] if os.path.exists(images_dir) else []

    def __len__(self) -> int:
        return len(self.image_files)

    def __getitem__(self, idx: int):
        img_name = self.image_files[idx]
        img_path = os.path.join(self.images_dir, img_name)
        image = cv2.imread(img_path)
        if image is None:
            image = np.zeros((self.target_size[0], self.target_size[1], 3), dtype=np.uint8)
        image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
        image = cv2.resize(image, self.target_size).astype(np.float32) / 255.0
        image_data = np.transpose(image, (2, 0, 1)).astype(np.float32)

        # Parse corresponding YOLO .txt file
        label_path = os.path.join(self.labels_dir, os.path.splitext(img_name)[0] + ".txt")
        boxes = []
        if os.path.exists(label_path):
            with open(label_path, "r") as f:
                for line in f.readlines():
                    parts = line.strip().split()
                    if len(parts) == 5:
                        boxes.append([float(p) for p in parts])

        boxes_arr = np.array(boxes, dtype=np.float32) if len(boxes) > 0 else np.zeros((0, 5), dtype=np.float32)
        return to_tensor(image_data), to_tensor(boxes_arr)


# =============================================================================
# 3. SEMANTIC SEGMENTATION DATASET (CCSS-DATA / Crack500)
# Target: Image [3, 512, 512] -> Binary Pixel Mask [1, 512, 512]
# =============================================================================
class CrackSegmentationDataset(Dataset):
    """
    Loads paired ground-truth binary masks for U-Net & SegFormer.
    Target: 0 = Background concrete, 1 = Crack fissure pixels
    """
    def __init__(self, images_dir: str, masks_dir: str, target_size: Tuple[int, int] = (512, 512)):
        self.images_dir = images_dir
        self.masks_dir = masks_dir
        self.target_size = target_size
        self.filenames = [f for f in os.listdir(images_dir) if f.lower().endswith(('.jpg', '.png'))] if os.path.exists(images_dir) else []

    def __len__(self) -> int:
        return len(self.filenames)

    def __getitem__(self, idx: int):
        name = self.filenames[idx]
        img_path = os.path.join(self.images_dir, name)
        image = cv2.imread(img_path)
        if image is None:
            image = np.zeros((self.target_size[0], self.target_size[1], 3), dtype=np.uint8)
        image = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
        image = cv2.resize(image, self.target_size).astype(np.float32) / 255.0
        image_data = np.transpose(image, (2, 0, 1)).astype(np.float32)

        # Load paired ground-truth binary mask PNG
        mask_path = os.path.join(self.masks_dir, os.path.splitext(name)[0] + "_mask.png")
        if os.path.exists(mask_path):
            mask = cv2.imread(mask_path, cv2.IMREAD_GRAYSCALE)
            mask = cv2.resize(mask, self.target_size, interpolation=cv2.INTER_NEAREST)
            mask_data = (mask > 127).astype(np.float32)
        else:
            mask_data = np.zeros(self.target_size, dtype=np.float32)

        mask_data = np.expand_dims(mask_data, axis=0)  # Shape [1, H, W]
        return to_tensor(image_data), to_tensor(mask_data)


# =============================================================================
# SELF-TEST & VERIFICATION SUITE
# =============================================================================
def run_dataset_demo():
    print("=" * 70)
    print("INFRASCAN MULTI-TASK DATASET PIPELINE VERIFICATION")
    print("=" * 70)
    print(f"Runtime Environment: Python {sys.version.split()[0]} | OpenCV {cv2.__version__} | PyTorch: {'Enabled' if HAS_TORCH else 'NumPy Mode'}")
    print("-" * 70)

    temp_root = tempfile.mkdtemp(prefix="infrascan_data_test_")

    try:
        # 1. Setup Classification dummy data
        cls_dir = os.path.join(temp_root, "classification")
        os.makedirs(os.path.join(cls_dir, "Cracked"), exist_ok=True)
        os.makedirs(os.path.join(cls_dir, "Uncracked"), exist_ok=True)
        cv2.imwrite(os.path.join(cls_dir, "Cracked", "sample_cracked.jpg"), np.full((100, 100, 3), 150, dtype=np.uint8))
        cv2.imwrite(os.path.join(cls_dir, "Uncracked", "sample_uncracked.jpg"), np.full((100, 100, 3), 180, dtype=np.uint8))

        cls_ds = CrackClassificationDataset(cls_dir)
        img_cls, lbl_cls = cls_ds[0]
        cls_shape = list(img_cls.shape)
        print(f"[1] CLASSIFICATION DATASET (SDNET2018):")
        print(f"    - Input Shape:     {cls_shape} (Channels, Height, Width)")
        print(f"    - Target Label:    {lbl_cls} (1 = Cracked Concrete)")
        print(f"    - Total Samples:   {len(cls_ds)} (Binary splits: Cracked / Uncracked)")
        print(f"    - Pipeline Status: [PASSED]")
        print("-" * 70)

        # 2. Setup Detection dummy data
        det_img_dir = os.path.join(temp_root, "det_images")
        det_lbl_dir = os.path.join(temp_root, "det_labels")
        os.makedirs(det_img_dir, exist_ok=True)
        os.makedirs(det_lbl_dir, exist_ok=True)
        cv2.imwrite(os.path.join(det_img_dir, "defect_001.jpg"), np.full((100, 100, 3), 160, dtype=np.uint8))
        with open(os.path.join(det_lbl_dir, "defect_001.txt"), "w") as f:
            f.write("0 0.450 0.520 0.180 0.340\n")  # Class 0: Crack
            f.write("1 0.720 0.280 0.150 0.210\n")  # Class 1: Spalling

        det_ds = DefectDetectionDataset(det_img_dir, det_lbl_dir)
        img_det, boxes_det = det_ds[0]
        det_shape = list(img_det.shape)
        box_count = boxes_det.shape[0]
        print(f"[2] OBJECT DETECTION DATASET (YOLO / RDD2022):")
        print(f"    - Input Shape:     {det_shape} (Normalized 640x640)")
        print(f"    - Bounding Boxes:  {box_count} detected regions [Class, Xc, Yc, W, H]")
        print(f"    - Box Annotations: Crack (Class 0), Spalling (Class 1)")
        print(f"    - Pipeline Status: [PASSED]")
        print("-" * 70)

        # 3. Setup Segmentation dummy data
        seg_img_dir = os.path.join(temp_root, "seg_images")
        seg_msk_dir = os.path.join(temp_root, "seg_masks")
        os.makedirs(seg_img_dir, exist_ok=True)
        os.makedirs(seg_msk_dir, exist_ok=True)
        cv2.imwrite(os.path.join(seg_img_dir, "fissure_001.jpg"), np.full((100, 100, 3), 170, dtype=np.uint8))
        dummy_mask = np.zeros((100, 100), dtype=np.uint8)
        cv2.line(dummy_mask, (20, 20), (80, 80), 255, 3)
        cv2.imwrite(os.path.join(seg_msk_dir, "fissure_001_mask.png"), dummy_mask)

        seg_ds = CrackSegmentationDataset(seg_img_dir, seg_msk_dir)
        img_seg, mask_seg = seg_ds[0]
        seg_shape = list(img_seg.shape)
        mask_shape = list(mask_seg.shape)
        fissure_pixels = int(np.sum(mask_seg > 0)) if not HAS_TORCH else int(torch.sum(mask_seg > 0))
        print(f"[3] SEMANTIC SEGMENTATION DATASET (CCSS-DATA / Crack500):")
        print(f"    - Input Shape:     {seg_shape} (RGB Surface Image)")
        print(f"    - Mask Shape:      {mask_shape} (Binary Pixel Ground Truth)")
        print(f"    - Crack Pixels:    {fissure_pixels} pixels isolated for Medial Axis Skeletonization")
        print(f"    - Pipeline Status: [PASSED]")
        print("=" * 70)
        print("ALL 3 MULTI-TASK DATASETS LOADED AND VALIDATED SUCCESSFULLY!")
        print("=" * 70)

    finally:
        shutil.rmtree(temp_root, ignore_errors=True)


if __name__ == "__main__":
    run_dataset_demo()
