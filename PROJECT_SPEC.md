# InfraScan — AI-Powered Crack & Damage Assessment for Civil Infrastructure
## Master Project Specification & Architecture Plan

---

### 1. Executive Summary & Objective
**InfraScan** is an enterprise-grade full-stack web application designed for civil engineers, infrastructure inspectors, and maintenance authorities. The platform automates visible defect detection, segmentation, classification, geometry extraction, and preliminary severity evaluation on structural surfaces including:
- **Bridges & Overpasses**
- **Concrete Walls & Retaining Structures**
- **Columns, Beams & Slabs**
- **Roads & Pavements**
- **Sidewalks & Pedestrian Infrastructure**
- **Tunnels & Dams**

> **Engineering Disclaimer**: InfraScan provides automated preliminary screening of visible surface defects. Visual assessments alone do not certify or determine internal structural integrity. All high-risk or critical findings require on-site evaluation by a qualified civil or structural engineer.

---

### 2. Workspace & Asset Inspection Summary
- **Current Workspace**: `e:\infosys project\`
- **Installed Runtime Environment**:
  - Python: `3.14.3`
  - Node.js: `v24.19.0`
  - npm: `11.17.0`
  - Database: PostgreSQL service installed (`postgresql-x64-18`); backend supports seamless dual-mode (PostgreSQL with graceful SQLite fallback for isolated testing/local execution).
- **Dataset & Synthetic Records Policy**:
  - Synthetic Excel records (`InfraScan_Demo_Dataset.xlsx`) are strictly treated as demonstration data, never as verified AI training labels.
  - Initial AI capabilities will run a modular, transparent inference pipeline featuring real OpenCV computer-vision algorithms (Laplacian quality assessment, adaptive thresholding, morphological skeletonization, contour geometry extraction) paired with an extensible Deep Learning interface (PyTorch / ONNX) and a clearly watermarked demonstration mode for unsupported classes.

---

### 3. System Architecture & Directory Layout

```
InfraScan/
│
├── frontend/                     # React Single Page Application
│   ├── public/                   # Static assets & icons
│   ├── src/
│   │   ├── components/           # Navbar, Sidebar, Modals, ImageUploader, MapView
│   │   ├── pages/                # Dashboard, Assets, Inspections, AnalysisView, Reports, Settings
│   │   ├── services/             # Axios API client, Auth state
│   │   ├── styles/               # Modern responsive design system (dark/light themes)
│   │   ├── App.jsx
│   │   └── index.jsx
│   └── package.json
│
├── backend/                      # FastAPI Python Application
│   ├── app/
│   │   ├── api/                  # REST routers: auth, assets, inspections, upload, ai, reports
│   │   ├── core/                 # Config, security (JWT), CORS, exceptions
│   │   ├── models/               # SQLAlchemy ORM models (Users, Assets, Inspections, Findings)
│   │   ├── schemas/              # Pydantic schemas for request/response validation
│   │   ├── services/             # Report generators (PDF, CSV, Excel), notifications
│   │   └── main.py               # FastAPI entrypoint
│   ├── uploads/                  # Secure file storage for inspection images
│   ├── requirements.txt
│   └── .env.example
│
├── database/                     # PostgreSQL & Migration Scripts
│   ├── schema.sql                # Complete relational DDL schema
│   ├── seed_demo_data.py         # Initial verified demo assets & inspector accounts
│   └── migrations/               # Database migration files
│
├── ai/                           # Computer Vision & Deep Learning Engines
│   ├── preprocessing.py          # Quality assessment (blur, lighting) & CLAHE enhancement
│   ├── crack_detector.py         # Crack localization & bounding box estimation
│   ├── crack_segmentor.py        # Pixel-level mask segmentation & skeletonization
│   ├── geometry_engine.py        # Crack length, width, area & density calculation
│   ├── severity_engine.py        # Transparent multi-factor severity scoring
│   ├── explainability.py         # Heatmaps & inspection overlays
│   └── model_registry.py         # Model versioning & supported class tracker
│
└── PROJECT_SPEC.md               # This document
```

---

### 4. Database Schema Specifications (PostgreSQL / SQLAlchemy)

The database models 8 core relational entities:
1. **`users`**: `id`, `email`, `hashed_password`, `full_name`, `role` (`ADMIN`, `CIVIL_ENGINEER`, `INSPECTOR`, `MAINTENANCE_ENGINEER`, `MANAGER`), `created_at`.
2. **`infrastructure_assets`**: `id`, `asset_code`, `name`, `asset_type`, `location_name`, `latitude`, `longitude`, `construction_year`, `material_type`, `department`, `created_at`.
3. **`inspections`**: `id`, `asset_id`, `inspector_id`, `inspection_date`, `status` (`SCHEDULED`, `IN_PROGRESS`, `COMPLETED`, `REQUIRES_REVIEW`), `weather_conditions`, `notes`, `created_at`.
4. **`inspection_images`**: `id`, `inspection_id`, `file_name`, `file_path`, `file_size`, `resolution`, `blur_score`, `is_blurry`, `brightness_score`, `created_at`.
5. **`ai_models`**: `id`, `model_name`, `version`, `model_type` (`DETECTION`, `SEGMENTATION`, `CLASSIFICATION`, `HYBRID`), `supported_classes`, `accuracy_score`, `is_active`.
6. **`damage_findings`**: `id`, `inspection_image_id`, `damage_category` (`CRACK`, `CONCRETE_SPALLING`, `CORROSION`, `POTHOLE`, `NO_DAMAGE`), `confidence`, `severity` (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`), `crack_length_px`, `max_crack_width_px`, `crack_area_px`, `crack_density_pct`, `bounding_boxes_json`, `mask_image_path`, `overlay_image_path`, `is_demo_prediction`.
7. **`maintenance_tasks`**: `id`, `finding_id`, `assigned_to_id`, `priority` (`ROUTINE`, `LOW`, `MEDIUM`, `HIGH`, `URGENT_REVIEW`), `title`, `description`, `status` (`OPEN`, `IN_PROGRESS`, `RESOLVED`, `VERIFIED`), `due_date`.
8. **`audit_logs`**: `id`, `user_id`, `action`, `resource_type`, `resource_id`, `timestamp`, `details_json`.

---

### 5. Multi-Stage Phased Implementation Plan

- **Stage 1 — Project Setup & Environment Initialization**:
  - Scaffold `InfraScan` directory tree.
  - Setup Python virtual environment & backend dependencies.
  - Setup React frontend scaffold with modern UI foundation and design tokens.
  - Validate baseline server boot.

- **Stage 2 — Database Architecture & Persistence**:
  - Implement SQLAlchemy models and `schema.sql`.
  - Implement database connection manager (PostgreSQL with SQLite fallback).
  - Seed baseline assets, user roles, and sample infrastructure data.
  - Verify database operations.

- **Stage 3 — Frontend Design & Application Layout**:
  - Modern, responsive civil-engineering UI.
  - Views:
    1. Operational Dashboard (KPIs, damage trends, inspection status).
    2. Asset Management & Map Overview (Leaflet.js integration).
    3. Inspection Workflow & Image Uploader with live quality validation.
    4. AI Analysis & Multi-Layer Overlay Viewer (Original / Mask / Heatmap / Metrics).
    5. Maintenance Task Board & Prioritization.
    6. Report Download Center (PDF, CSV, Excel).
    7. Model Management & Settings (active versions & supported classes).

- **Stage 4 — Image Processing & AI Engine**:
  - Quality assessment: Laplacian variance for blur; mean luminance for lighting.
  - Preprocessing: CLAHE contrast enhancement, bilateral filtering.
  - Crack segmentation: Morphological skeletonization, contour analysis, pixel width/length profiling.
  - Explainable overlay generation (bounding boxes, heatmaps, segmentation masks).
  - Clearly distinguish verified model predictions from demonstration fallbacks.

- **Stage 5 — End-to-End Workflow & Integration**:
  - Connect upload → preprocessing → AI inference → database persistence → frontend result rendering.
  - Automated PDF report generator with embedded inspection images and engineering disclaimers.

- **Stage 6 — Verification, Automated Testing & Documentation**:
  - Unit tests for backend endpoints and image processing logic.
  - Cross-browser verification with Antigravity browser subagent.
  - Complete README with deployment instructions.
