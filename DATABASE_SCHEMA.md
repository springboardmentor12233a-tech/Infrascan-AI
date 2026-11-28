# InfraScan AI — Database Schema Documentation

This document describes all database tables, their columns, data types, constraints, relationships, and indexes for the InfraScan AI platform.

---

## Database Configuration

| Property | Value |
|---|---|
| **RDBMS** | PostgreSQL 15+ (SQLite for testing) |
| **ORM** | SQLAlchemy 2.x (declarative base) |
| **Naming Convention** | `snake_case` for tables and columns |
| **Auto-migrations** | `Base.metadata.create_all()` on startup |
| **Connection string** | `DATABASE_URL` environment variable |

---

## Entity-Relationship Overview

```mermaid
erDiagram
    users ||--o{ inspections : "inspector_id"
    users ||--o{ infrastructure_assets : "created_by"
    users ||--o{ audit_logs : "user_id"
    users ||--o{ notifications : "user_id"
    users ||--o{ maintenance_tasks : "assigned_to"
    infrastructure_assets ||--o{ inspections : "asset_id"
    infrastructure_assets ||--o{ maintenance_tasks : "asset_id"
    inspections ||--o{ images : "inspection_id"
    inspections ||--o{ maintenance_tasks : "inspection_id"
    inspections ||--o{ report_records : "inspection_id"
    images ||--o{ ai_predictions : "image_id"
    ai_predictions ||--|| severity_assessments : "prediction_id"
    ai_predictions ||--o{ damage_measurements : "prediction_id"
    ai_predictions }o--|| model_versions : "model_version_id"
```

---

## Tables

### 1. `users`

Stores all registered platform users.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `user_id` | `INTEGER` | PK, AUTO_INCREMENT, INDEXED | Primary key |
| `full_name` | `VARCHAR(100)` | NOT NULL | User's display name |
| `email` | `VARCHAR(255)` | UNIQUE, NOT NULL, INDEXED | Login email |
| `password_hash` | `VARCHAR(255)` | NOT NULL | bcrypt-hashed password |
| `role` | `VARCHAR(50)` | NOT NULL, DEFAULT `'inspector'` | One of: `civil_engineer`, `inspector`, `maintenance_engineer`, `manager`, `admin` |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT `TRUE` | Account active status |
| `created_at` | `TIMESTAMP WITH TZ` | NOT NULL, DEFAULT `NOW()` | Registration timestamp |

**Relationships:**
- **Has many** `notifications` (cascade delete)
- **Referenced by** `inspections.inspector_id`, `infrastructure_assets.created_by`, `audit_logs.user_id`, `maintenance_tasks.assigned_to`, `maintenance_tasks.created_by`, `severity_assessments.reviewed_by`, `report_records.generated_by`

---

### 2. `infrastructure_assets`

Stores physical infrastructure assets to be inspected.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `asset_id` | `INTEGER` | PK, AUTO_INCREMENT, INDEXED | Primary key |
| `name` | `VARCHAR(150)` | NOT NULL, INDEXED | Asset display name |
| `asset_type` | `VARCHAR(50)` | NOT NULL, INDEXED | One of: `building`, `bridge`, `road`, `tunnel`, `dam`, `concrete_structure`, `retaining_wall`, `industrial` |
| `material_type` | `VARCHAR(50)` | NOT NULL, INDEXED | One of: `concrete`, `asphalt`, `steel`, `masonry`, `other` |
| `address` | `VARCHAR(255)` | NULLABLE | Physical address |
| `latitude` | `FLOAT` | NOT NULL | GPS latitude |
| `longitude` | `FLOAT` | NOT NULL | GPS longitude |
| `construction_year` | `INTEGER` | NOT NULL | Year built |
| `responsible_department` | `VARCHAR(100)` | NOT NULL | Department responsible |
| `inspection_frequency_days` | `INTEGER` | NOT NULL | Recommended inspection interval |
| `importance_level` | `VARCHAR(20)` | NOT NULL | One of: `low`, `medium`, `high` |
| `created_by` | `INTEGER` | FK → `users.user_id`, ON DELETE SET NULL | Creator user |
| `created_at` | `TIMESTAMP WITH TZ` | NOT NULL, DEFAULT `NOW()` | Creation timestamp |

**Relationships:**
- **Has many** `inspections` (cascade delete)
- **Has many** `maintenance_tasks`
- **Belongs to** `users` (creator)

---

### 3. `inspections`

Stores inspection records linked to assets and inspectors.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `inspection_id` | `INTEGER` | PK, AUTO_INCREMENT, INDEXED | Primary key |
| `asset_id` | `INTEGER` | FK → `infrastructure_assets.asset_id`, ON DELETE CASCADE, NOT NULL | Inspected asset |
| `inspector_id` | `INTEGER` | FK → `users.user_id`, ON DELETE RESTRICT, NOT NULL | Assigned inspector |
| `inspection_date` | `DATE` | NOT NULL | Scheduled inspection date |
| `status` | `VARCHAR(30)` | NOT NULL, DEFAULT `'assigned'` | One of: `assigned`, `in_progress`, `completed`, `reviewed` |
| `created_at` | `TIMESTAMP WITH TZ` | NOT NULL, DEFAULT `NOW()` | Creation timestamp |

**Relationships:**
- **Belongs to** `infrastructure_assets` (asset)
- **Belongs to** `users` (inspector)
- **Has many** `images` (cascade delete)
- **Has many** `maintenance_tasks` (cascade delete)
- **Has many** `report_records` (cascade delete)

---

### 4. `images`

Stores uploaded infrastructure photographs with quality metrics and preprocessing state.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `image_id` | `INTEGER` | PK, AUTO_INCREMENT, INDEXED | Primary key |
| `inspection_id` | `INTEGER` | FK → `inspections.inspection_id`, ON DELETE CASCADE, NOT NULL, INDEXED | Parent inspection |
| `uploaded_by` | `INTEGER` | FK → `users.user_id`, ON DELETE SET NULL | Uploader |
| `file_path` | `VARCHAR(255)` | NOT NULL | Relative path to original file |
| `original_filename` | `VARCHAR(255)` | NOT NULL | Original upload filename |
| `file_hash` | `VARCHAR(64)` | NOT NULL, INDEXED | SHA-256 hash for dedup |
| `width_px` | `INTEGER` | NOT NULL | Image width in pixels |
| `height_px` | `INTEGER` | NOT NULL | Image height in pixels |
| `file_size_bytes` | `INTEGER` | NOT NULL | File size |
| `source` | `VARCHAR(30)` | NOT NULL, DEFAULT `'phone'` | One of: `phone`, `camera`, `drone` |
| `blur_score` | `FLOAT` | NOT NULL, DEFAULT `0.0` | Laplacian variance (sharpness) |
| `brightness_score` | `FLOAT` | NOT NULL, DEFAULT `0.0` | Mean brightness (0–255) |
| `quality_status` | `VARCHAR(20)` | NOT NULL, DEFAULT `'passed'` | One of: `passed`, `warning`, `rejected` |
| `quality_notes` | `TEXT` | NULLABLE | Quality warnings/notes |
| `gps_latitude` | `FLOAT` | NULLABLE | EXIF GPS latitude |
| `gps_longitude` | `FLOAT` | NULLABLE | EXIF GPS longitude |
| `captured_at` | `TIMESTAMP WITH TZ` | NULLABLE | EXIF capture time |
| `uploaded_at` | `TIMESTAMP WITH TZ` | NOT NULL, DEFAULT `NOW()` | Upload timestamp |
| `processed_file_path` | `VARCHAR(255)` | NULLABLE | Preprocessed image path |
| `preprocess_status` | `VARCHAR(20)` | NOT NULL, DEFAULT `'not_run'` | Preprocessing state |
| `preprocess_steps` | `TEXT` | NULLABLE | Comma-separated pipeline steps |
| `preprocessed_at` | `TIMESTAMP WITH TZ` | NULLABLE | Preprocessing timestamp |

**Relationships:**
- **Belongs to** `inspections`
- **Belongs to** `users` (uploader)
- **Has many** `ai_predictions` (cascade delete)

---

### 5. `model_versions`

Registry of AI models available for inference.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `model_version_id` | `INTEGER` | PK, AUTO_INCREMENT, INDEXED | Primary key |
| `model_name` | `VARCHAR(100)` | NOT NULL | e.g., `"YOLOv8-seg"` |
| `version_tag` | `VARCHAR(50)` | NOT NULL | e.g., `"v1.0"` |
| `model_type` | `VARCHAR(50)` | NOT NULL | `"segmentation"`, `"classification"`, `"detection"` |
| `architecture` | `VARCHAR(100)` | NULLABLE | e.g., `"YOLOv8n"` |
| `dataset` | `VARCHAR(200)` | NULLABLE | Training dataset name |
| `weight_file_path` | `VARCHAR(500)` | NULLABLE | Path to `.pt` weights |
| `is_active` | `BOOLEAN` | NOT NULL, DEFAULT `TRUE` | Available for use |
| `is_default` | `BOOLEAN` | NOT NULL, DEFAULT `FALSE` | Default model for inference |
| `box_precision` | `FLOAT` | NULLABLE | Box precision metric |
| `box_recall` | `FLOAT` | NULLABLE | Box recall metric |
| `box_map50` | `FLOAT` | NULLABLE | Box mAP@0.5 |
| `box_map50_95` | `FLOAT` | NULLABLE | Box mAP@0.5:0.95 |
| `mask_precision` | `FLOAT` | NULLABLE | Mask precision |
| `mask_recall` | `FLOAT` | NULLABLE | Mask recall |
| `mask_map50` | `FLOAT` | NULLABLE | Mask mAP@0.5 |
| `mask_map50_95` | `FLOAT` | NULLABLE | Mask mAP@0.5:0.95 |
| `pixel_iou` | `FLOAT` | NULLABLE | Pixel-level IoU |
| `notes` | `TEXT` | NULLABLE | Free-text notes |
| `created_at` | `TIMESTAMP WITH TZ` | NOT NULL, DEFAULT `NOW()` | Registration timestamp |

**Relationships:**
- **Has many** `ai_predictions`

---

### 6. `ai_predictions`

Stores detection, segmentation, and classification results per image.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `prediction_id` | `INTEGER` | PK, AUTO_INCREMENT, INDEXED | Primary key |
| `image_id` | `INTEGER` | FK → `images.image_id`, ON DELETE CASCADE, NOT NULL, INDEXED | Source image |
| `model_version_id` | `INTEGER` | FK → `model_versions.model_version_id`, ON DELETE SET NULL | Model used |
| `status` | `VARCHAR(20)` | NOT NULL, DEFAULT `'pending'` | One of: `pending`, `running`, `completed`, `failed` |
| `error_message` | `TEXT` | NULLABLE | Error details if failed |
| `has_crack` | `BOOLEAN` | NULLABLE | True if crack detected |
| `overall_confidence` | `FLOAT` | NULLABLE | Highest detection confidence (0–1) |
| `damage_categories` | `JSON` | NULLABLE | List of detected category names |
| `damage_category_scores` | `JSON` | NULLABLE | `{category: confidence}` map |
| `bounding_boxes` | `JSON` | NULLABLE | List of `{x1, y1, x2, y2, confidence, category}` |
| `mask_file_path` | `VARCHAR(255)` | NULLABLE | Saved binary mask image path |
| `overlay_file_path` | `VARCHAR(255)` | NULLABLE | Saved overlay visualization path |
| `xai_file_path` | `VARCHAR(255)` | NULLABLE | Saved XAI panel image path |
| `crack_pixel_count` | `INTEGER` | NULLABLE | Mask pixel count |
| `total_pixel_count` | `INTEGER` | NULLABLE | Image total pixels |
| `crack_coverage_ratio` | `FLOAT` | NULLABLE | Ratio of cracked pixels |
| `inference_time_ms` | `FLOAT` | NULLABLE | Processing time |
| `created_at` | `TIMESTAMP WITH TZ` | NOT NULL, DEFAULT `NOW()` | Prediction timestamp |
| `updated_at` | `TIMESTAMP WITH TZ` | NULLABLE, ON UPDATE `NOW()` | Last update |

**Allowed Damage Categories:**
`crack`, `concrete_spalling`, `surface_corrosion`, `exposed_reinforcement`, `pothole`, `surface_deformation`, `delamination`, `water_leakage`, `surface_deterioration`, `material_erosion`

**Relationships:**
- **Belongs to** `images`
- **Belongs to** `model_versions`
- **Has one** `severity_assessments` (cascade delete)
- **Has many** `damage_measurements` (cascade delete)

---

### 7. `damage_measurements`

Stores crack geometry computed from segmentation masks.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `measurement_id` | `INTEGER` | PK, AUTO_INCREMENT, INDEXED | Primary key |
| `prediction_id` | `INTEGER` | FK → `ai_predictions.prediction_id`, ON DELETE CASCADE, NOT NULL, INDEXED | Parent prediction |
| `crack_length_px` | `FLOAT` | NULLABLE | Skeleton-based crack length (pixels) |
| `crack_width_px` | `FLOAT` | NULLABLE | Average crack width (pixels) |
| `crack_area_px` | `INTEGER` | NULLABLE | Total crack area (pixels) |
| `crack_orientation_deg` | `FLOAT` | NULLABLE | Dominant orientation (0–180°) |
| `crack_density` | `FLOAT` | NULLABLE | crack_area / total_area |
| `branching_count` | `INTEGER` | NULLABLE | Number of branch points |
| `calibration_px_per_mm` | `FLOAT` | NULLABLE | Calibration scale (if provided) |
| `crack_length_mm` | `FLOAT` | NULLABLE | Length in mm (calibrated only) |
| `crack_width_mm` | `FLOAT` | NULLABLE | Width in mm (calibrated only) |
| `crack_area_mm2` | `FLOAT` | NULLABLE | Area in mm² (calibrated only) |
| `measurement_notes` | `TEXT` | NULLABLE | Notes/limitations |
| `measurement_method` | `VARCHAR(50)` | NULLABLE, DEFAULT `'opencv_skeleton'` | Measurement algorithm used |
| `created_at` | `TIMESTAMP WITH TZ` | NOT NULL, DEFAULT `NOW()` | Measurement timestamp |

**Relationships:**
- **Belongs to** `ai_predictions`

> [!IMPORTANT]
> Real-world measurements (mm) are only populated when `calibration_px_per_mm` is provided. Pixel-based measurements are always available when a segmentation mask exists.

---

### 8. `severity_assessments`

Stores damage severity ratings per prediction (one-to-one with ai_predictions).

| Column | Type | Constraints | Description |
|---|---|---|---|
| `assessment_id` | `INTEGER` | PK, AUTO_INCREMENT, INDEXED | Primary key |
| `prediction_id` | `INTEGER` | FK → `ai_predictions.prediction_id`, ON DELETE CASCADE, UNIQUE, INDEXED | One assessment per prediction |
| `severity_level` | `INTEGER` | NOT NULL, DEFAULT `0` | 0=No Damage, 1=Minor, 2=Moderate, 3=Severe, 4=Critical |
| `severity_label` | `VARCHAR(80)` | NOT NULL | Human-readable label |
| `severity_score` | `FLOAT` | NULLABLE | Composite score (0–100) |
| `severity_explanation` | `TEXT` | NULLABLE | Rule-by-rule explanation |
| `maintenance_priority` | `VARCHAR(30)` | NOT NULL, DEFAULT `'routine_monitoring'` | One of: `routine_monitoring`, `low_priority`, `medium_priority`, `high_priority`, `urgent_engineering_review` |
| `is_reviewed` | `BOOLEAN` | NOT NULL, DEFAULT `FALSE` | Engineer review status |
| `reviewed_by` | `INTEGER` | FK → `users.user_id`, ON DELETE SET NULL | Reviewing engineer |
| `reviewed_at` | `TIMESTAMP WITH TZ` | NULLABLE | Review timestamp |
| `engineer_severity_override` | `INTEGER` | NULLABLE | Overridden severity (0–4) |
| `engineer_notes` | `TEXT` | NULLABLE | Engineer comments |
| `created_at` | `TIMESTAMP WITH TZ` | NOT NULL, DEFAULT `NOW()` | Assessment timestamp |
| `updated_at` | `TIMESTAMP WITH TZ` | NULLABLE, ON UPDATE `NOW()` | Last update |

**Severity Level Map:**

| Level | Label | Priority |
|---|---|---|
| 0 | No Visible Damage | `routine_monitoring` |
| 1 | Minor Damage | `low_priority` |
| 2 | Moderate Damage | `medium_priority` |
| 3 | Severe Damage | `high_priority` |
| 4 | Critical / Requires Urgent Engineering Review | `urgent_engineering_review` |

**Relationships:**
- **Belongs to** `ai_predictions`
- **Belongs to** `users` (reviewer)

---

### 9. `maintenance_tasks`

Tracks maintenance work items resulting from inspections.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `task_id` | `INTEGER` | PK, AUTO_INCREMENT, INDEXED | Primary key |
| `inspection_id` | `INTEGER` | FK → `inspections.inspection_id`, ON DELETE CASCADE, NOT NULL, INDEXED | Triggering inspection |
| `asset_id` | `INTEGER` | FK → `infrastructure_assets.asset_id`, ON DELETE CASCADE, NOT NULL, INDEXED | Target asset |
| `prediction_id` | `INTEGER` | FK → `ai_predictions.prediction_id`, ON DELETE SET NULL | Related AI prediction |
| `title` | `VARCHAR(200)` | NOT NULL | Task title |
| `description` | `TEXT` | NULLABLE | Detailed description |
| `priority` | `VARCHAR(30)` | NOT NULL, DEFAULT `'routine_monitoring'` | Priority level |
| `status` | `VARCHAR(20)` | NOT NULL, DEFAULT `'pending'` | One of: `pending`, `in_progress`, `completed`, `cancelled` |
| `assigned_to` | `INTEGER` | FK → `users.user_id`, ON DELETE SET NULL | Assigned engineer |
| `created_by` | `INTEGER` | FK → `users.user_id`, ON DELETE SET NULL | Task creator |
| `due_date` | `DATE` | NULLABLE | Target completion date |
| `follow_up_inspection_date` | `DATE` | NULLABLE | Scheduled follow-up |
| `completed_at` | `TIMESTAMP WITH TZ` | NULLABLE | Completion timestamp |
| `created_at` | `TIMESTAMP WITH TZ` | NOT NULL, DEFAULT `NOW()` | Creation timestamp |
| `updated_at` | `TIMESTAMP WITH TZ` | NULLABLE, ON UPDATE `NOW()` | Last update |

**Relationships:**
- **Belongs to** `inspections`, `infrastructure_assets`
- **Belongs to** `users` (assignee, creator)

---

### 10. `notifications`

In-app notification system for users.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `notification_id` | `INTEGER` | PK, AUTO_INCREMENT, INDEXED | Primary key |
| `user_id` | `INTEGER` | FK → `users.user_id`, ON DELETE CASCADE, NOT NULL, INDEXED | Recipient |
| `notification_type` | `VARCHAR(50)` | NOT NULL | Type (see allowed types below) |
| `level` | `VARCHAR(20)` | NOT NULL, DEFAULT `'info'` | One of: `info`, `low`, `medium`, `high`, `critical` |
| `title` | `VARCHAR(200)` | NOT NULL | Notification title |
| `message` | `TEXT` | NOT NULL | Notification body |
| `entity_type` | `VARCHAR(50)` | NULLABLE | Related entity type |
| `entity_id` | `INTEGER` | NULLABLE | Related entity ID |
| `link_url` | `VARCHAR(500)` | NULLABLE | Frontend navigation URL |
| `is_read` | `BOOLEAN` | NOT NULL, DEFAULT `FALSE` | Read status |
| `read_at` | `TIMESTAMP WITH TZ` | NULLABLE | Read timestamp |
| `created_at` | `TIMESTAMP WITH TZ` | NOT NULL, DEFAULT `NOW()` | Creation timestamp |

**Allowed notification types:** `inspection_assigned`, `inspection_completed`, `damage_detected`, `severe_damage`, `engineering_review_required`, `maintenance_task_assigned`, `maintenance_deadline_approaching`, `report_generated`, `follow_up_required`, `system`

**Relationships:**
- **Belongs to** `users`

---

### 11. `report_records`

Tracks generated inspection reports and their files.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `report_id` | `INTEGER` | PK, AUTO_INCREMENT, INDEXED | Primary key |
| `inspection_id` | `INTEGER` | FK → `inspections.inspection_id`, ON DELETE CASCADE, NOT NULL, INDEXED | Report subject |
| `generated_by` | `INTEGER` | FK → `users.user_id`, ON DELETE SET NULL | Report generator |
| `report_format` | `VARCHAR(10)` | NOT NULL | One of: `pdf`, `csv`, `excel`, `json` |
| `status` | `VARCHAR(20)` | NOT NULL, DEFAULT `'pending'` | One of: `pending`, `generating`, `completed`, `failed` |
| `file_path` | `VARCHAR(500)` | NULLABLE | Relative path to report file |
| `file_size_bytes` | `INTEGER` | NULLABLE | Report file size |
| `error_message` | `TEXT` | NULLABLE | Error details if failed |
| `created_at` | `TIMESTAMP WITH TZ` | NOT NULL, DEFAULT `NOW()` | Generation start time |
| `completed_at` | `TIMESTAMP WITH TZ` | NULLABLE | Generation completion time |

**Relationships:**
- **Belongs to** `inspections`
- **Belongs to** `users` (generator)

---

### 12. `audit_logs`

Records platform actions for auditing and security.

| Column | Type | Constraints | Description |
|---|---|---|---|
| `log_id` | `INTEGER` | PK, AUTO_INCREMENT, INDEXED | Primary key |
| `user_id` | `INTEGER` | FK → `users.user_id`, ON DELETE SET NULL | Actor |
| `action` | `VARCHAR(100)` | NOT NULL | Action type (e.g., `"login"`, `"create_asset"`) |
| `entity_type` | `VARCHAR(50)` | NULLABLE | Affected entity type |
| `entity_id` | `VARCHAR(50)` | NULLABLE | Affected entity ID |
| `ip_address` | `VARCHAR(45)` | NULLABLE | Client IP |
| `created_at` | `TIMESTAMP WITH TZ` | NOT NULL, DEFAULT `NOW()` | Action timestamp |

---

## Indexes Summary

| Table | Indexed Columns |
|---|---|
| `users` | `user_id` (PK), `email` (UNIQUE) |
| `infrastructure_assets` | `asset_id` (PK), `name`, `asset_type`, `material_type` |
| `inspections` | `inspection_id` (PK) |
| `images` | `image_id` (PK), `inspection_id`, `file_hash` |
| `model_versions` | `model_version_id` (PK) |
| `ai_predictions` | `prediction_id` (PK), `image_id` |
| `damage_measurements` | `measurement_id` (PK), `prediction_id` |
| `severity_assessments` | `assessment_id` (PK), `prediction_id` (UNIQUE) |
| `maintenance_tasks` | `task_id` (PK), `inspection_id`, `asset_id` |
| `notifications` | `notification_id` (PK), `user_id` |
| `report_records` | `report_id` (PK), `inspection_id` |
| `audit_logs` | `log_id` (PK) |

---

## Notes

- All foreign keys use standard PostgreSQL cascading rules.
- JSON columns (`damage_categories`, `damage_category_scores`, `bounding_boxes`) are stored as PostgreSQL `JSONB` in production or plain JSON text in SQLite (for testing).
- Timestamps use timezone-aware `TIMESTAMP WITH TIME ZONE` in PostgreSQL.
- The `severity_assessments` table has a `UNIQUE` constraint on `prediction_id` to enforce one-to-one with `ai_predictions`.
