# PROJECT_AUDIT.md — InfraScan AI
**Audit Date:** 2026-11-28  
**Auditor:** Senior Full-Stack / AI Engineer  
**Purpose:** Baseline assessment before Milestone 3 & 4 implementation

---

## 1. TECHNOLOGY STACK

### Frontend
| Component | Technology |
|-----------|-----------|
| Framework | React 19.2 (TypeScript) |
| Build Tool | Vite 8.3 |
| Routing | React Router DOM 7.18 |
| Styling | TailwindCSS 4.3 |
| HTTP Client | Axios 1.20 |
| Linting | oxlint |

### Backend
| Component | Technology |
|-----------|-----------|
| Framework | FastAPI + Uvicorn |
| ORM | SQLAlchemy (psycopg2-binary) |
| Database | PostgreSQL (`infrascan_db`) |
| Auth | JWT (PyJWT) + bcrypt |
| File Upload | python-multipart |
| Image Processing | Pillow + OpenCV (headless) + NumPy |
| Visualization | matplotlib |
| Testing | pytest + httpx + FastAPI TestClient |

### AI/ML
| Component | Technology |
|-----------|-----------|
| Dataset | SDNET2018 (Deck, Pavement, Wall) |
| Crack Detection | YOLOv8 segmentation (trained, .pt NOT in repo) |
| Quality Checks | Laplacian variance (blur), grayscale mean (brightness) |
| Preprocessing | CLAHE on LAB, optional bilateral denoise, unsharp mask, letterbox resize, normalization |

---

## 2. EXISTING FEATURES (WHAT IS IMPLEMENTED)

### ✅ Milestone 1 — Completed
- Full EDA of SDNET2018 dataset (image readability, dimensions, class/surface distribution)
- Image quality analysis (blur, brightness, duplicates, near-duplicates)
- Data leakage checks across splits
- Annotation issue identification
- Outputs: `results/milestone_1/` CSVs + EDA_Plots/

### ✅ Milestone 2 — Completed
- Baseline YOLOv8 segmentation model trained and evaluated
- Official test set results: Box Precision 84.5%, Mask mAP@50 62.1%
- Threshold analysis (confidence 0.01–0.25; operating point 0.25, Pixel IoU: 0.6162)
- Error analysis: 200 validation images, mean Pixel IoU 0.6116
- Outputs: `results/milestone_2/` JSON + CSVs + Report.txt

### ✅ Backend — Fully Implemented
- JWT authentication (OAuth2 password flow, 30-min tokens, bcrypt hashing)
- RBAC with 5 roles: admin, manager, civil_engineer, inspector, maintenance_engineer
- Full User CRUD with role management and activate/deactivate
- Infrastructure Asset CRUD (paginated, search/filter, GeoJSON export endpoint)
- Inspection Workflow (create, list, status transitions: assigned → in_progress → completed → reviewed)
- Image Upload Pipeline (batch, per-file format/size/resolution/SHA-256 dedup/EXIF/blur/brightness validation)
- CLAHE Preprocessing Pipeline (runs as BackgroundTask on upload, re-triggerable)
- Authenticated Image Serving (streaming with role enforcement)
- Audit Logging (AuditLog table, all mutations)
- Health check endpoint

### ✅ Frontend — Fully Implemented
- Login + Register (auto inspector role, JWT in localStorage, 401 auto-redirect)
- Protected Routes with role-gating
- Dashboard with role-scoped permission summary
- Assets Page (paginated table, search/filter, Add/Edit modal, Delete, Asset Detail link)
- Asset Detail Page (metadata + inspection history)
- Inspections Page (list, status filter, New Inspection modal, status transition buttons, Upload link)
- Inspection Detail / Gallery (Original ↔ CLAHE tab switcher, preprocessing badges, GPS, delete)
- Upload Page (asset/inspection dropdown, drag-and-drop, camera capture, preview grid, progress bar)
- Profile Page (view info, update name, change password)
- Users Page (admin: table, role dropdown, activate/deactivate toggle)
- Navbar (role-aware links)
- AuthenticatedImage component (blob URL with token)

---

## 3. DATABASE SCHEMA (5 Tables)

| Table | Key Columns |
|-------|-------------|
| `users` | user_id, full_name, email, password_hash, role, is_active, created_at |
| `infrastructure_assets` | asset_id, name, asset_type, material_type, address, latitude, longitude, construction_year, importance_level, etc. |
| `inspections` | inspection_id, asset_id, inspector_id, inspection_date, status, created_at |
| `images` | image_id, inspection_id, file_path, blur_score, brightness_score, quality_status, gps_latitude, gps_longitude, processed_file_path, preprocess_status, etc. |
| `audit_logs` | log_id, user_id, action, entity_type, entity_id, ip_address, created_at |

---

## 4. API ENDPOINTS (EXISTING)

| Group | Count | Endpoints |
|-------|-------|-----------|
| Auth | 2 | POST /auth/register, POST /auth/login |
| Users | 7 | GET/PUT /users/me, POST /users/me/change-password, GET /users/inspectors, GET /users, PUT /users/{id}/role, PUT /users/{id}/active |
| Assets | 6 | POST/GET /assets, GET /assets/geojson, GET/PUT/DELETE /assets/{id} |
| Inspections | 4 | POST/GET /inspections, GET/PUT /inspections/{id}, PUT /inspections/{id}/status |
| Images | 8 | POST/GET /inspections/{id}/images, POST /inspections/{id}/preprocess, GET/POST/DELETE /images/{id}, GET /images/{id}/file, GET /images/{id}/processed |
| Health | 1 | GET /health |

---

## 5. PARTIALLY COMPLETED FEATURES

| Feature | Status | Notes |
|---------|--------|-------|
| AI Inference Pipeline | 🟡 Partial | Preprocessing built; NO inference router yet; YOLOv8 .pt weights not in repo |
| `maintenance_engineer` role | 🟡 Partial | Listed in roles but no special routes/logic |
| Map Visualization | 🟡 Partial | GeoJSON backend endpoint exists; no Leaflet frontend component |
| Testing | 🟡 Partial | Only 5 auth tests; no tests for assets/inspections/images/AI |

---

## 6. MISSING FEATURES (TO BE BUILT IN M3 & M4)

### Milestone 3 Gaps
- [ ] AI Inference endpoint (crack detection + segmentation)
- [ ] Multi-class damage classification (concrete spalling, corrosion, potholes, etc.)
- [ ] Damage severity assessment engine
- [ ] Crack geometry measurement (length, width, area, orientation, density)
- [ ] Explainable AI visualization (Grad-CAM, overlays)
- [ ] Geographic damage mapping frontend (Leaflet.js)
- [ ] Historical inspection comparison
- [ ] Maintenance prioritization workflow
- [ ] Role-specific dashboards (Inspector, Civil Engineer, Manager, Admin)
- [ ] AI prediction storage tables (DB schema expansion)

### Milestone 4 Gaps
- [ ] Automated inspection report generation (PDF, CSV, Excel, JSON)
- [ ] Notifications and alert system (in-app + DB-backed)
- [ ] Complete frontend-backend AI integration
- [ ] Expanded test suite (units, API, integration, E2E)
- [ ] Performance optimization
- [ ] Docker configuration (Dockerfile, docker-compose.yml)
- [ ] Deployment preparation
- [ ] Full documentation suite

---

## 7. EXISTING BUGS / LIMITATIONS

| Issue | Severity | Notes |
|-------|----------|-------|
| YOLOv8 .pt weights missing from repo | Critical | Model results cannot be reproduced without weights |
| No `.env.example` | Medium | Onboarding friction |
| No Alembic migrations | Medium | Schema changes via raw SQL ALTER TABLE |
| No Docker configuration | Low (for dev) | Needed for M4 |
| No E2E tests | Low (for dev) | Needed for M4 |
| `manager` role logic partial on inspections | Low | Minor parity gap |

---

## 8. FILES THAT MUST BE PRESERVED

- `backend/app/main.py` — Application entry point
- `backend/app/config.py` — Settings (extend, do not replace)
- `backend/app/database.py` — DB connection
- `backend/app/models/` — All 5 model files
- `backend/app/routers/` — All 5 router files
- `backend/app/services/` — security.py, audit.py, image_service.py, preprocess_service.py
- `backend/app/ai/quality.py` — Quality scoring
- `backend/app/ai/preprocessing.py` — Preprocessing pipeline
- `backend/tests/test_auth.py` — Existing tests
- `frontend/src/` — All existing pages, components, context, api/client
- `results/milestone_1/` — EDA outputs
- `results/milestone_2/` — Model evaluation outputs
- `notebooks/` — EDA and preprocessing demo notebooks

---

## 9. DEPENDENCIES & SETUP

### Backend
```bash
cd backend
pip install -r requirements.txt
# Set up PostgreSQL: create database infrascan_db
# Copy .env.example to .env and configure
uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev  # Starts on http://localhost:5173
```

---

## 10. AI MODELS & DATASETS

| Item | Location | Status |
|------|----------|--------|
| SDNET2018 Dataset | External (not in repo) | Used in M1/M2 training |
| YOLOv8 Segmentation Weights | Not in repo | Trained in M2; .pt file missing |
| Quality Module | backend/app/ai/quality.py | ✅ In repo |
| Preprocessing Module | backend/app/ai/preprocessing.py | ✅ In repo |

**Note:** For M3, a lightweight inference model will be loaded from the best available checkpoint. If YOLOv8 weights cannot be located, a pre-trained model from the Ultralytics hub will be used as fallback with clear documentation.
