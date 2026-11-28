# PROJECT_ARCHITECTURE.md — InfraScan

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        FRONTEND (React 19)                       │
│  Login │ Dashboard │ Assets │ Inspections │ Upload │ Map │ Reports│
│  ────────────────────────────────────────────────────────────── │
│  TailwindCSS 4  │  React Router 7  │  Axios  │  Leaflet.js     │
└──────────────────────────┬──────────────────────────────────────┘
                           │ HTTP/JSON (JWT Bearer)
┌──────────────────────────▼──────────────────────────────────────┐
│                     BACKEND (FastAPI)                             │
│  ┌────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────────┐  │
│  │  Auth  │  │  Assets  │  │Inspections│  │     Images       │  │
│  │ Router │  │  Router  │  │  Router   │  │     Router       │  │
│  └────────┘  └──────────┘  └──────────┘  └──────────────────┘  │
│  ┌────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────────┐  │
│  │Analysis│  │Maintenance│ │  Reports  │  │  Notifications   │  │
│  │ Router │  │  Router  │  │  Router   │  │     Router       │  │
│  └───┬────┘  └──────────┘  └────┬─────┘  └──────────────────┘  │
│      │                          │                                │
│  ┌───▼──────────────────────────▼──────────────────────────┐    │
│  │               SERVICES LAYER                             │    │
│  │  analysis_service │ report_service │ notification_service │   │
│  │  image_service    │ preprocess_service │ audit_service    │   │
│  └───┬──────────────────────────────────────────────────────┘    │
│      │                                                           │
│  ┌───▼──────────────────────────────────────────────────────┐    │
│  │                 AI ENGINE                                 │    │
│  │  inference.py  │ geometry.py │ severity.py │ xai.py       │   │
│  │  quality.py    │ preprocessing.py                         │   │
│  │  YOLOv8 (Ultralytics) │ OpenCV │ scikit-image            │   │
│  └──────────────────────────────────────────────────────────┘    │
│                                                                   │
│  ┌──────────────────────────────────────────────────────────┐    │
│  │            SQLAlchemy ORM │ Pydantic Schemas              │   │
│  └──────────────────────────┬───────────────────────────────┘    │
└─────────────────────────────┼───────────────────────────────────┘
                              │
                   ┌──────────▼──────────┐
                   │   PostgreSQL 15     │
                   │   12 Tables         │
                   └─────────────────────┘
```

## Database Tables (12)

| # | Table | Purpose |
|---|-------|---------|
| 1 | users | User accounts and roles |
| 2 | infrastructure_assets | Physical infrastructure records |
| 3 | inspections | Inspection scheduling and tracking |
| 4 | images | Uploaded inspection photos |
| 5 | audit_logs | Action audit trail |
| 6 | model_versions | AI model registry |
| 7 | ai_predictions | Crack detection results per image |
| 8 | damage_measurements | Crack geometry per prediction |
| 9 | severity_assessments | Damage severity per prediction |
| 10 | maintenance_tasks | Maintenance work items |
| 11 | notifications | In-app alert system |
| 12 | report_records | Generated report metadata |

## API Routers (10)

| Router | Prefix | Endpoints |
|--------|--------|-----------|
| auth | /auth | 2 (register, login) |
| users | /users | 7 (profile, list, role mgmt) |
| assets | /assets | 6 (CRUD, GeoJSON) |
| inspections | /inspections | 4 (CRUD, status) |
| images | /images | 8 (upload, serve, preprocess) |
| analysis | /analysis | 8 (trigger, results, mask, overlay, XAI, severity override, summary, models) |
| maintenance | /maintenance | 5 (CRUD, status) |
| notifications | /notifications | 5 (list, read, read-all, delete, count) |
| dashboard | /dashboard | 2 (stats, geospatial) |
| reports | /reports | 2 (generate, history) |

## AI Pipeline Flow

```
Image Upload → Quality Check → CLAHE Preprocessing
                                      ↓
                              YOLOv8 Inference
                              (crack detection + segmentation)
                                      ↓
                           ┌──────────┼──────────┐
                           ↓          ↓          ↓
                      Geometry    Severity    XAI Viz
                     (skeleton)  (rule-based)  (panel)
                           ↓          ↓          ↓
                        DB Store   DB Store   File Store
                                      ↓
                              Notifications
                              (if critical)
```

## Authentication & Authorization

- JWT tokens (30-min expiry) via OAuth2 password flow
- 5 roles: `admin`, `manager`, `civil_engineer`, `inspector`, `maintenance_engineer`
- Role-based endpoint access via `require_roles()` dependency
- Passwords hashed with bcrypt

## Frontend Pages (12)

| Page | Route | Access |
|------|-------|--------|
| Login | /login | Public |
| Register | /register | Public |
| Dashboard | /dashboard | All roles (role-specific views) |
| Assets | /assets | All roles |
| Asset Detail | /assets/:id | All roles |
| Inspections | /inspections | All roles |
| Inspection Detail | /inspections/:id | All roles |
| Upload | /upload | Inspector, Engineer, Admin |
| Map | /map | All roles |
| Maintenance | /maintenance | Engineer, Manager, Admin, Maintenance |
| Reports | /inspections/:id/report | All roles |
| Profile | /profile | All roles |
| Users | /users | Admin only |
