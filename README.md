# InfraScan — AI-Powered Crack & Damage Assessment for Civil Infrastructure

InfraScan is a full-stack, AI-driven inspection and damage assessment platform for civil infrastructure including bridges, concrete walls, columns and beams, pavements, and tunnels. The system automates visible defect detection, segmentation, classification, geometry extraction (crack length, width, density), preliminary severity scoring, and structured inspection report generation.

> **Engineering Notice**: InfraScan provides automated preliminary screening of visible surface damage to aid maintenance planning. Visual assessments alone do not certify structural integrity. Critical findings require hands-on evaluation by a qualified civil or structural engineer.

---

## 1. System Architecture

```
InfraScan/
├── frontend/               # React (Vite) UI with dashboards, image uploader, results viewer & Leaflet mapping
├── backend/                # FastAPI REST API, image validation, report generators (PDF/CSV/Excel)
├── database/               # PostgreSQL schema, migrations, and seed scripts
├── ai/                     # OpenCV image processing, crack segmentation, geometry & severity engines
├── PROJECT_SPEC.md         # Master project specification & requirements
└── README.md               # Setup and execution guide
```

---

## 2. Prerequisites & Requirements

- **Python**: 3.10+ (Tested on Python 3.14)
- **Node.js**: v18+ (Tested on Node v24.19.0)
- **Database**: PostgreSQL (Service `postgresql-x64-18`) or SQLite fallback for local development

---

## 3. Quickstart & Installation

### Backend Setup
```bash
# Navigate to backend directory
cd InfraScan/backend

# Virtual environment is located in backend/venv
# Windows activation:
.\venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Run the backend API server
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
API Documentation will be available at: `http://localhost:8000/docs`

### Frontend Setup
```bash
# Navigate to frontend directory
cd InfraScan/frontend

# Install dependencies
npm install

# Launch development server
npm run dev
```
Frontend web application will be accessible at: `http://localhost:5173`

---

## 4. Automated Tests & Verification
```bash
# Run backend test suite (12 unit and integration tests)
cd InfraScan/backend
.\venv\Scripts\python.exe -m pytest -v

# Run AI performance benchmark across resolutions
.\venv\Scripts\python.exe ..\ai\benchmark.py

# Verify frontend build
cd ../frontend
npm run build
```

---

## 5. Development Roadmap & Status

- [x] **Stage 1 — Project Setup**: Directory scaffolding, FastAPI backend, React frontend, environment config, automated test harness.
- [x] **Stage 2 — Database**: Persistent storage, SQLAlchemy ORM models, PostgreSQL schema DDL, seed data, and unit tests passing.
- [x] **Stage 3 — Frontend**: Civil engineering dashboard, Leaflet GIS mapping, interactive inspection uploader, multi-layer damage visualizer.
- [x] **Stage 4 — Image Processing & AI**: OpenCV preprocessing (Laplacian blur/luminance checks, CLAHE), Black Top-Hat crack segmentation, medial axis skeletonization, distance transform width profiling, ACI 224R severity scoring.
- [x] **Stage 5 — Complete Workflow**: End-to-end integration (`/api/analysis/inspect/{id}/upload`), persistence of findings, automated maintenance task routing, ReportLab PDF certificates, CSV exports, and multi-tab Excel workbooks.
- [x] **Stage 6 — Verification & Testing**: End-to-end system testing, performance benchmarks, and comprehensive user guide.

---

## 6. Performance Benchmarks

Measured on standard CPU hardware running the complete OpenCV & AI pipeline:

| Resolution | Width × Height | Preprocessing | Detection | Skeletonization | HUD & Visuals | Total Latency | Throughput |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **VGA** | $640 \times 480$ | 41.9 ms | 6.4 ms | 9.7 ms | 48.3 ms | **112.6 ms** | **8.9 FPS** |
| **HD** | $1280 \times 720$ | 121.1 ms | 9.9 ms | 32.6 ms | 65.1 ms | **244.9 ms** | **4.1 FPS** |
| **Full HD** | $1920 \times 1080$ | 232.6 ms | 20.3 ms | 101.5 ms | 103.5 ms | **485.0 ms** | **2.1 FPS** |

---

## 7. Documentation
- [Master Project Specification](file:///e:/infosys%20project/InfraScan/PROJECT_SPEC.md)
- [Civil Engineering Field Inspector User Guide](file:///e:/infosys%20project/InfraScan/USER_GUIDE.md)
