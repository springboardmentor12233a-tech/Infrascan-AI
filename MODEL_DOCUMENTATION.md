# InfraScan AI — Model Documentation

This document covers the AI/ML models, training datasets, evaluation metrics, inference pipeline, and auxiliary analysis modules used in InfraScan.

---

## 1. Model Architecture Overview

### 1.1 Primary Model — YOLOv8n-seg

InfraScan uses **YOLOv8 Nano Segmentation** as its primary crack detection model, trained during Milestone 2.

| Property | Value |
|---|---|
| **Architecture** | YOLOv8n-seg (Ultralytics) |
| **Task** | Instance Segmentation |
| **Input Size** | 640 × 640 (auto-scaled with padding) |
| **Backbone** | CSPDarknet53 (Nano variant) |
| **Neck** | PANet (Path Aggregation Network) |
| **Head** | Decoupled segmentation head |
| **Parameters** | ~3.4M |
| **Framework** | PyTorch via Ultralytics SDK |
| **Weight Format** | `.pt` (PyTorch checkpoint) |

### 1.2 Why YOLOv8n-seg?

- **Real-time capable**: Fast inference suitable for web deployment.
- **Instance segmentation**: Provides both bounding boxes AND pixel-level masks.
- **Small footprint**: Can run on CPU-only environments (no GPU required).
- **Transfer learning**: Strong pretrained backbone on COCO, fine-tuned on SDNET2018.

---

## 2. Training Dataset — SDNET2018

### 2.1 Dataset Description

| Property | Value |
|---|---|
| **Name** | SDNET2018 (Structural Defects Network) |
| **Source** | Utah State University |
| **Domain** | Concrete crack detection in bridge decks, walls, and pavements |
| **Total Images** | ~56,000 (256 × 256 patches) |
| **Classes** | 2 — Cracked / Not Cracked |
| **Format** | JPEG images organized by surface type (D/P/W) |

### 2.2 Milestone 1 — EDA Summary

Exploratory Data Analysis (Milestone 1) characterized the dataset:

- **Class Distribution**: Approximately balanced across cracked/not-cracked after filtering.
- **Surface Types**: D (Deck), P (Pavement), W (Wall) — each with cracked and non-cracked subsets.
- **Image Quality**: Grayscale-dominant, controlled conditions, 256×256 resolution.
- **Preprocessing Applied**: Resizing, normalization, CLAHE enhancement.

### 2.3 Training Configuration (Milestone 2)

| Parameter | Value |
|---|---|
| **Pretrained Weights** | `yolov8n-seg.pt` (COCO pretrained) |
| **Epochs** | 100 |
| **Batch Size** | 16 |
| **Optimizer** | SGD with momentum 0.937 |
| **Learning Rate** | 0.01 (cosine annealing) |
| **Image Size** | 640 |
| **Augmentations** | Mosaic, MixUp, HSV jitter, flip, scale |
| **Confidence Threshold** | 0.25 (inference default) |
| **NMS IoU Threshold** | 0.45 |

---

## 3. Evaluation Metrics (Milestone 2 Results)

Metrics from `results/milestone_2/full_test_metrics.json`:

### 3.1 Detection (Bounding Box) Metrics

| Metric | Value |
|---|---|
| **Precision** | 0.845 |
| **Recall** | 0.703 |
| **mAP@0.5** | 0.745 |
| **mAP@0.5:0.95** | — |

### 3.2 Segmentation (Mask) Metrics

| Metric | Value |
|---|---|
| **Mask Precision** | 0.842 |
| **Mask Recall** | 0.622 |
| **Mask mAP@0.5** | 0.621 |
| **Mask mAP@0.5:0.95** | — |
| **Pixel IoU** | 0.616 |

### 3.3 Interpretation

- **Detection performance is strong** (84.5% precision) — the model is reliable at identifying crack locations.
- **Segmentation recall is moderate** (62.2%) — the model captures major crack regions but may miss fine hairline cracks.
- **Pixel IoU of 0.616** indicates good agreement between predicted and ground-truth masks, adequate for severity assessment.

> [!IMPORTANT]
> These metrics reflect the SDNET2018 fine-tuned model. If the trained `.pt` weights are not available, the system falls back to COCO-pretrained `yolov8n-seg.pt`, which will NOT detect cracks accurately.

---

## 4. Inference Pipeline

### 4.1 Pipeline Architecture

```mermaid
flowchart LR
    A["Input Image (BGR)"] --> B["YOLOv8 Predict"]
    B --> C["Extract Bounding Boxes"]
    B --> D["Extract Segmentation Masks"]
    C --> E["Build Category Scores"]
    D --> F["Combine into Binary Mask"]
    F --> G["Heuristic Classification"]
    E --> H["InferenceResult"]
    G --> H
    F --> I["Draw Overlay"]
    I --> H
```

### 4.2 Module: `backend/app/ai/inference.py`

**Core Function: `run_inference(image_bgr, weight_path, conf_threshold, iou_threshold, image_size)`**

1. **Model Loading**: Singleton pattern — loads once, caches in memory. Falls back to pretrained if custom weights not found.
2. **Detection**: Runs `model.predict()` with configurable thresholds.
3. **Box Extraction**: Extracts `(x1, y1, x2, y2, confidence, category)` for each detection.
4. **Mask Extraction**: Resizes per-instance masks to original resolution, combines via bitwise OR.
5. **Heuristic Classification**: Post-inference image analysis for secondary damage categories:
   - **Surface corrosion**: HSV color analysis for reddish-orange hues (rust).
   - **Water leakage**: Dark bluish-grey region detection.
   - **Concrete spalling**: High local variance + large coverage ratio.
6. **Overlay Generation**: Draws colored mask overlay (40% alpha) + bounding boxes with labels.

**Returns**: `InferenceResult` dataclass containing all results.

### 4.3 Supported Damage Categories

| Category | Detection Source | Notes |
|---|---|---|
| `crack` | YOLOv8 (Class 0) | Primary model output |
| `surface_corrosion` | Heuristic (HSV color) | Rust/orange detection |
| `water_leakage` | Heuristic (HSV color) | Blue-grey region detection |
| `concrete_spalling` | Heuristic (texture) | High Laplacian variance |
| `exposed_reinforcement` | Not supported | Would require dedicated model |
| `pothole` | Not supported | Would require dedicated model |
| `surface_deformation` | Not supported | Would require dedicated model |
| `delamination` | Not supported | Would require dedicated model |
| `surface_deterioration` | Not supported | Would require dedicated model |
| `material_erosion` | Not supported | Would require dedicated model |

> [!WARNING]
> Only `crack` has model-backed detection. Other categories are either heuristic-based (lower confidence) or unsupported. The system honestly reports which detection method was used.

---

## 5. Crack Geometry Module

### 5.1 Module: `backend/app/ai/geometry.py`

Computes crack measurements from binary segmentation masks using computer vision.

#### Measurements Computed

| Measurement | Method | Unit |
|---|---|---|
| **Crack Length** | Skeleton path length (Zhang-Suen thinning or morphological) | pixels (or mm if calibrated) |
| **Crack Width** | Distance transform on mask (mean perpendicular width) | pixels (or mm if calibrated) |
| **Crack Area** | Sum of non-zero mask pixels | pixels² (or mm² if calibrated) |
| **Orientation** | PCA on mask coordinates (dominant axis angle) | degrees (0–180°) |
| **Branching Count** | Skeleton junction point detection (3+ connected neighbors) | count |
| **Crack Density** | crack_area / total_image_area | ratio (0–1) |

#### Calibration

- Real-world dimensions (mm) are **only computed** when `calibration_px_per_mm` is explicitly provided.
- Without calibration, all measurements are in **pixel units**.
- Measurement notes always document whether calibration was used.

> [!CAUTION]
> Never invent real-world dimensions from an uncalibrated image. The system enforces this by requiring explicit calibration input.

---

## 6. Severity Assessment Engine

### 6.1 Module: `backend/app/ai/severity.py`

Rule-based severity scoring system with explainable outputs.

#### Severity Levels

| Level | Label | Score Range | Priority |
|---|---|---|---|
| 0 | No Visible Damage | 0–9 | Routine Monitoring |
| 1 | Minor Damage | 10–29 | Low Priority |
| 2 | Moderate Damage | 30–54 | Medium Priority |
| 3 | Severe Damage | 55–79 | High Priority |
| 4 | Critical / Requires Urgent Engineering Review | 80–100 | Urgent Engineering Review |

#### Scoring Rules (8 rules, cumulative)

1. **Detection Confidence** (0–20 pts): Based on `overall_confidence`.
2. **Coverage Ratio** (0–25 pts): Based on `crack_coverage_ratio`.
3. **High-Risk Category** (+10 pts): Triggered by `exposed_reinforcement`, `concrete_spalling`, or `surface_corrosion`.
4. **Material Multiplier** (×1.0–1.3): Higher for `steel` and `masonry`.
5. **Importance Boost** (+5–10 pts): For `high` importance assets.
6. **Worsening Trend** (+8 pts): If severity increased from previous inspection.
7. **Multiple Defects** (+5 pts): If 3+ damage categories detected simultaneously.
8. **Large Area** (+5 pts): If crack area > 10,000 pixels.

Each rule produces an explanation string stored in `severity_explanation`.

#### Engineer Override

- Civil engineers and admins can override the AI severity assessment.
- Overrides are tracked with `reviewed_by`, `reviewed_at`, and `engineer_notes`.
- The original AI assessment is preserved for audit.

---

## 7. Explainable AI (XAI) Visualization

### 7.1 Module: `backend/app/ai/xai.py`

Generates a composite 2×2 visualization panel:

| Quadrant | Content |
|---|---|
| **Top-Left** | Original image |
| **Top-Right** | Detection overlay (mask + boxes) |
| **Bottom-Left** | Binary segmentation mask |
| **Bottom-Right** | Summary panel (severity, categories, confidence, measurements) |

The XAI panel is saved as a single PNG image and served via the `/analysis/images/{id}/xai` endpoint.

---

## 8. Analysis Service Orchestration

### Module: `backend/app/services/analysis_service.py`

End-to-end pipeline that orchestrates all AI modules:

```mermaid
flowchart TD
    A["Trigger Analysis (POST)"] --> B["Load Image from Disk"]
    B --> C["Run YOLOv8 Inference"]
    C --> D["Compute Crack Geometry"]
    D --> E["Assess Severity"]
    E --> F["Generate XAI Panel"]
    F --> G["Save Mask/Overlay/XAI to Disk"]
    G --> H["Persist Results to Database"]
    H --> I["Create Notifications"]
    I --> J["Return Prediction ID"]
```

Analysis runs asynchronously via FastAPI `BackgroundTasks` to avoid blocking the API.

---

## 9. Model Version Registry

The `model_versions` table tracks all models with their metrics. On application startup, the system seeds a default model version record with Milestone 2 metrics:

```json
{
  "model_name": "YOLOv8-seg",
  "version_tag": "v1.0-sdnet2018",
  "model_type": "segmentation",
  "architecture": "YOLOv8n",
  "dataset": "SDNET2018",
  "is_default": true,
  "box_precision": 0.845,
  "box_recall": 0.703,
  "box_map50": 0.745,
  "mask_precision": 0.842,
  "mask_recall": 0.622,
  "mask_map50": 0.621,
  "pixel_iou": 0.616
}
```

---

## 10. Limitations & Disclaimers

> [!CAUTION]
> **Critical Safety Disclaimer**: AI-based crack detection is an assistive tool only. It CANNOT determine structural safety or load-bearing capacity. Any critical findings (severity level 4) MUST be reviewed by a qualified structural engineer before action is taken.

### Technical Limitations

1. **Single-class primary detection**: The YOLOv8 model is trained on SDNET2018 for binary crack/no-crack only. Multi-class detection relies on heuristic post-processing.
2. **Image quality dependency**: Performance degrades with low-resolution, blurry, or poorly lit images.
3. **No depth estimation**: Cannot determine crack depth from 2D images alone.
4. **Uncalibrated measurements**: Without a physical reference scale, measurements are pixel-based approximations only.
5. **Domain specificity**: Trained on concrete surfaces (decks, pavements, walls). May not generalize well to other materials or surface types.
6. **Heuristic limitations**: Secondary damage categories (corrosion, spalling, water leakage) use color/texture heuristics that can be affected by lighting conditions.
7. **No temporal analysis**: Cannot automatically track the same crack across different inspections unless images are manually aligned.

### Model Improvement Roadmap

- Fine-tune on multi-class damage datasets (e.g., CODEBRIM, RDD2022).
- Experiment with EfficientNet, ConvNeXt, or SegFormer architectures.
- Implement Grad-CAM attention visualization for deeper interpretability.
- Add depth estimation from stereo pairs or structured light.
