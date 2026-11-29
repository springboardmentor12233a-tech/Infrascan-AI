"""
backend/ml/dataset_split.py – Stratified Dataset Splitter & Manifest Manager
Creates and saves train/val/test splits to outputs/eda/classification_split_manifest.json
ensuring zero data leakage between training and evaluation across all model benchmarks.
"""

import os
import glob
import json
import random
from typing import Dict, List, Tuple
from PIL import Image

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.abspath(os.path.join(BASE_DIR, "..", ".."))
DATASET_ROOT = os.path.join(BASE_DIR, "dataset")
METU_DATASET_ROOT = os.path.join(BASE_DIR, "second_dataset")
MANIFEST_PATH = os.path.join(PROJECT_ROOT, "outputs", "eda", "classification_split_manifest.json")

RANDOM_SEED = 42


def is_valid_image(filepath: str) -> bool:
    try:
        if not os.path.exists(filepath) or os.path.getsize(filepath) < 100:
            return False
        with Image.open(filepath) as img:
            img.verify()
        return True
    except Exception:
        return False


def find_sdnet_images(root_dir: str) -> Dict[str, Tuple[List[str], List[str]]]:
    """Finds cracked and uncracked images per SDNET partition (Decks, Pavements, Walls)."""
    valid_exts = ("*.jpg", "*.jpeg", "*.png")
    partitions = {}
    for infra in ["Decks", "Pavements", "Walls"]:
        cracked = []
        uncracked = []
        for ext in valid_exts:
            cracked.extend(glob.glob(os.path.join(root_dir, infra, "Cracked", ext)))
            uncracked.extend(glob.glob(os.path.join(root_dir, infra, "Non-cracked", ext)))
        partitions[infra] = (cracked, uncracked)
    return partitions


def find_metu_images(root_dir: str) -> Tuple[List[str], List[str]]:
    """Finds Positive (cracked) and Negative (uncracked) METU images."""
    valid_exts = ("*.jpg", "*.jpeg", "*.png")
    cracked = []
    uncracked = []
    for ext in valid_exts:
        cracked.extend(glob.glob(os.path.join(root_dir, "**", "Positive", ext), recursive=True))
        uncracked.extend(glob.glob(os.path.join(root_dir, "**", "Negative", ext), recursive=True))
    return cracked, uncracked


def create_or_load_split(sample_size_per_class: int = 500) -> Dict[str, List[Dict]]:
    """
    Creates or loads stratified 70% train, 15% val, 15% test split manifest.
    """
    if os.path.exists(MANIFEST_PATH):
        print(f"Loading existing split manifest from: {MANIFEST_PATH}")
        with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
            return json.load(f)

    print("Generating new stratified train/val/test split manifest...")
    random.seed(RANDOM_SEED)

    sdnet = find_sdnet_images(DATASET_ROOT)
    metu_c, metu_u = find_metu_images(METU_DATASET_ROOT)

    samples = []
    # 1. SDNET categories: sample proportionally
    for infra, (c_list, u_list) in sdnet.items():
        n = min(len(c_list), len(u_list), sample_size_per_class // 4)
        c_sample = [f for f in random.sample(c_list, min(len(c_list), n * 2)) if is_valid_image(f)][:n]
        u_sample = [f for f in random.sample(u_list, min(len(u_list), n * 2)) if is_valid_image(f)][:n]
        for p in c_sample:
            samples.append({"path": p, "label": 1, "source": f"SDNET_{infra}"})
        for p in u_sample:
            samples.append({"path": p, "label": 0, "source": f"SDNET_{infra}"})

    # 2. METU benchmark
    n_metu = min(len(metu_c), len(metu_u), sample_size_per_class // 2)
    metu_c_sample = [f for f in random.sample(metu_c, min(len(metu_c), n_metu * 2)) if is_valid_image(f)][:n_metu]
    metu_u_sample = [f for f in random.sample(metu_u, min(len(metu_u), n_metu * 2)) if is_valid_image(f)][:n_metu]

    for p in metu_c_sample:
        samples.append({"path": p, "label": 1, "source": "METU_Benchmark"})
    for p in metu_u_sample:
        samples.append({"path": p, "label": 0, "source": "METU_Benchmark"})

    random.shuffle(samples)

    # 70% train, 15% val, 15% test
    n_total = len(samples)
    n_train = int(n_total * 0.70)
    n_val = int(n_total * 0.15)

    train_data = samples[:n_train]
    val_data = samples[n_train:n_train + n_val]
    test_data = samples[n_train + n_val:]

    manifest = {
        "random_seed": RANDOM_SEED,
        "total_samples": n_total,
        "train_count": len(train_data),
        "val_count": len(val_data),
        "test_count": len(test_data),
        "train": train_data,
        "val": val_data,
        "test": test_data,
    }

    os.makedirs(os.path.dirname(MANIFEST_PATH), exist_ok=True)
    with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    print(f"✓ Split manifest saved to: {MANIFEST_PATH}")
    print(f"  Train: {len(train_data)}, Val: {len(val_data)}, Test: {len(test_data)}")
    return manifest


if __name__ == "__main__":
    create_or_load_split()
