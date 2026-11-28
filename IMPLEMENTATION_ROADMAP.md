# IMPLEMENTATION_ROADMAP.md — InfraScan AI
**Created:** 2026-11-28  
**Scope:** Milestone 3 & Milestone 4

---

## OVERVIEW

This roadmap defines the precise implementation order for completing InfraScan's remaining milestones. The existing M1 and M2 work (EDA, YOLOv8 training, full backend/frontend for auth/assets/inspections/images) is preserved. We build on top.

---

## PHASE 1 — Audit & Preservation ✅ COMPLETE
- [x] Repository audit completed → PROJECT_AUDIT.md
- [x] Technology stack documented
- [x] Missing features identified
- [x] DB schema documented

---

## PHASE 2 — Database Schema Expansion (M3 prerequisite)

New tables to add:
- `ai_predictions` — stores crack detection results per image
- `damage_measurements` — crack geometry per prediction
- `severity_assessments` — damage severity per inspection/image
- `maintenance_tasks` — maintenance work items
- `notifications` — in-app alert system
- `model_versions` — model registry
- `report_records` — generated report metadata
- `inspection_comparisons` — historical diff records

---

## PHASE 3 — Milestone 3: AI & Analytics Backend

### 3A. AI Inference Service
- Load YOLOv8 segmentation model (from local path or Ultralytics hub fallback)
- Crack detection endpoint: `POST /images/{id}/analyze`
- Multi-class damage classification (SDNET2018 categories + extended)
- Confidence scoring
- Bounding box + mask storage

### 3B. Crack Geometry Module
- OpenCV-based skeleton extraction
- Length, width, area, orientation, branching, density calculation
- Pixel-based measurements (mm conversion only with calibration)
- Store in `damage_measurements`

### 3C. Severity Assessment Engine
- Rule-based scoring (category + area + density + confidence + material + history)
- 5-level severity scale
- Explainable reason generation
- Engineer override endpoint
- Store in `severity_assessments`

### 3D. XAI Visualization
- Grad-CAM implementation (for CNN-based models)
- Overlay generation (detection + segmentation mask)
- Side-by-side comparison image generation
- Serve via `/images/{id}/visualization`

### 3E. Geographic Mapping API
- Extend assets/images with damage severity for GeoJSON export
- Hotspot aggregation endpoint
- Historical comparison endpoint

### 3F. Maintenance Prioritization
- Priority calculation engine (5 levels)
- Maintenance task CRUD
- Task assignment and status tracking
- Follow-up scheduling

### 3G. Historical Comparison
- Inspection timeline endpoint
- Image comparison (mask overlap, damage area change)
- Severity trend calculation

---

## PHASE 4 — Milestone 3: Frontend

### 4A. AI Analysis Workspace
- "Analyze Image" button on Inspection Detail
- Real-time progress indicator
- Results panel: overlay + mask + confidence + severity
- Crack geometry display
- XAI visualization panel

### 4B. Geographic Map Component
- Leaflet.js integration
- Asset markers (severity-colored)
- Inspection history popups
- Damage hotspot layer
- Filtering controls

### 4C. Role-Specific Dashboards
- Inspector Dashboard (assigned/pending/completed + images + defects)
- Civil Engineer Dashboard (damage analysis + crack measurements + AI results)
- Manager Dashboard (assets overview + high-priority findings + maintenance + trends)
- Admin Dashboard (user management + model performance + system activity + audit logs)

### 4D. Historical Comparison UI
- Timeline view
- Side-by-side image viewer
- Damage progression chart

### 4E. Maintenance Prioritization UI
- Priority queue display
- Task creation + assignment form
- Status tracking board

---

## PHASE 5 — Milestone 4: Reporting & Export

### 5A. Report Generation Engine
- ReportLab-based PDF generation
- Professional cover page + sections
- Embedded images (original + mask + XAI)
- Tables: damage categories, measurements, severity
- Limitations disclaimer
- CSV export (pandas)
- Excel export (openpyxl)
- JSON export

### 5B. Report API
- `POST /inspections/{id}/report` — generate report
- `GET /reports/{id}` — fetch report metadata
- `GET /reports/{id}/download?format=pdf|csv|excel|json` — download

### 5C. Report Frontend
- Report generation button on Inspection Detail
- Download dropdown (PDF/CSV/Excel/JSON)
- Report history list

---

## PHASE 6 — Milestone 4: Notifications

### 6A. Notification System Backend
- `notifications` table with read/unread, level, timestamp, link
- Notification creation triggers (inspection assigned, damage detected, severity critical, etc.)
- Notification API: GET /notifications, PUT /notifications/{id}/read, PUT /notifications/read-all

### 6B. Notification Frontend
- Bell icon in Navbar with unread badge
- Notification dropdown panel
- Notification settings page
- Toast notifications for real-time events

---

## PHASE 7 — Milestone 4: Testing

### Test Files to Create
- `backend/tests/test_assets.py`
- `backend/tests/test_inspections.py`
- `backend/tests/test_images.py`
- `backend/tests/test_ai_inference.py`
- `backend/tests/test_severity.py`
- `backend/tests/test_reports.py`
- `backend/tests/test_notifications.py`
- `backend/tests/test_security.py`
- `frontend/src/__tests__/` — React component tests

Execute all tests and document results in TESTING_REPORT.md.

---

## PHASE 8 — Milestone 4: Docker & Deployment

### Docker Files
- `Dockerfile.backend`
- `Dockerfile.frontend`
- `docker-compose.yml`
- `.dockerignore`
- `.env.example`

### Deployment Prep
- Production environment config
- Health checks in docker-compose
- Volume mounts for uploads + DB
- Deployment guide (AWS/Azure options)

---

## PHASE 9 — Milestone 4: Documentation

| File | Status |
|------|--------|
| README.md | Update |
| PROJECT_ARCHITECTURE.md | Create |
| API_DOCUMENTATION.md | Create |
| DATABASE_SCHEMA.md | Create |
| MODEL_DOCUMENTATION.md | Create |
| SETUP_GUIDE.md | Create |
| USER_GUIDE.md | Create |
| TESTING_REPORT.md | Create after test run |
| DEPLOYMENT_GUIDE.md | Create |

---

## PHASE 10 — PDF Report Generation

### PDF 1: InfraScan_Milestone_3_Report.pdf
- 20-section academic report
- Actual screenshots from running application
- Real model metrics from M2 results
- ReportLab generation

### PDF 2: InfraScan_Milestone_4_Report.pdf
- 23-section academic report
- Testing results (actual execution)
- Docker/deployment configuration documentation
- ReportLab generation

---

## IMPLEMENTATION PRIORITY ORDER

```
1. DB Schema Expansion      ← Prerequisite for everything
2. AI Inference Service     ← Core M3 feature
3. Crack Geometry Module    ← Dependent on inference
4. Severity Assessment      ← Dependent on geometry
5. Maintenance Tasks        ← Dependent on severity
6. Notifications Backend    ← Can start early
7. Frontend AI Workspace    ← Dependent on inference API
8. Geographic Map           ← Relatively independent
9. Dashboards               ← Dependent on all data
10. Report Generation       ← Dependent on all data
11. Testing Suite           ← Run after features complete
12. Docker & Deployment     ← Final packaging
13. Documentation           ← Final documentation
14. PDF Reports             ← Final deliverables
```

---

## TECHNOLOGY ADDITIONS (NEW DEPENDENCIES)

### Backend (requirements.txt additions)
```
ultralytics          # YOLOv8 inference
torch                # PyTorch (CPU mode if no GPU)
torchvision          # Vision transforms
reportlab            # PDF generation
openpyxl             # Excel export
pandas               # CSV/Excel manipulation
scikit-image         # Crack geometry (skeletonization)
scipy                # Morphological analysis
leaflet              # (Frontend, via npm)
```

### Frontend (package.json additions)
```
leaflet              # Map rendering
react-leaflet        # React wrapper for Leaflet
recharts             # Charts for dashboards
```
