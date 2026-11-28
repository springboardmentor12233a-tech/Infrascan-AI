# InfraScan — AI-Powered Crack & Damage Assessment for Civil Infrastructure

![Python](https://img.shields.io/badge/Python-3.11-blue) ![FastAPI](https://img.shields.io/badge/FastAPI-0.100+-green) ![React](https://img.shields.io/badge/React-19-61DAFB) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-336791) ![YOLOv8](https://img.shields.io/badge/YOLOv8-Ultralytics-purple) ![Docker](https://img.shields.io/badge/Docker-Ready-2496ED)

## Overview

InfraScan is an AI-powered infrastructure inspection platform that detects, segments, classifies, measures, and assesses cracks and visible damage in buildings, roads, bridges, tunnels, and other civil infrastructure.

## Features

### Milestone 1 & 2 (Completed)
- Exploratory Data Analysis of SDNET2018 dataset
- YOLOv8 segmentation model training and evaluation (Mask mAP@50: 62.1%, Pixel IoU: 61.6%)
- Image quality analysis (blur detection, brightness scoring)
- CLAHE preprocessing pipeline

### Milestone 3 — Damage Assessment & Analytics
- **Multi-Class Damage Detection** — crack, spalling, corrosion, potholes, delamination, water staining
- **Crack Geometry Measurement** — length, width, area, orientation, branching, density (pixel-based)
- **Severity Assessment Engine** — 5-level rule-based scoring with explainable reasoning
- **XAI Visualization** — composite analysis panels (overlay, mask, summary)
- **Geographic Damage Map** — Leaflet.js + OpenStreetMap with severity-colored markers
- **Historical Inspection Comparison** — timeline and trend tracking
- **Maintenance Prioritization** — task creation, assignment, status tracking
- **Role-Specific Dashboards** — Inspector, Civil Engineer, Manager, Admin views

### Milestone 4 — Reporting, Testing & Deployment
- **Report Generation** — PDF, CSV, Excel, JSON export with professional formatting
- **Notification System** — in-app alerts with read/unread tracking
- **Full Frontend-Backend Integration** — all workflows connected end-to-end
- **Test Suite** — pytest-based unit, API, security tests
- **Docker Configuration** — multi-container deployment with docker-compose
- **Comprehensive Documentation**

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, TypeScript, TailwindCSS 4, Vite 8 |
| Backend | FastAPI, SQLAlchemy, Pydantic |
| Database | PostgreSQL 15 |
| AI/ML | YOLOv8 (Ultralytics), PyTorch, OpenCV, scikit-image |
| Reports | ReportLab (PDF), openpyxl (Excel), pandas (CSV) |
| Maps | Leaflet.js, OpenStreetMap |
| Auth | JWT (PyJWT) + bcrypt |
| Deployment | Docker, docker-compose, Nginx |

## Quick Start

### Prerequisites
- Python 3.11+
- Node.js 20+
- PostgreSQL 15+

### Backend
```bash
cd backend
python -m venv venv
venv\Scripts\activate        # Windows
pip install -r requirements.txt
# Create PostgreSQL database: infrascan_db
# Copy .env.example to .env and configure
uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

### Docker
```bash
docker-compose up --build
# Frontend: http://localhost
# Backend API: http://localhost:8000
# API Docs: http://localhost:8000/docs
```

## Project Structure
```
Infrascan-AI/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI application
│   │   ├── config.py            # Settings
│   │   ├── database.py          # DB connection
│   │   ├── deps.py              # Auth dependencies
│   │   ├── models/              # SQLAlchemy models (12 tables)
│   │   ├── schemas/             # Pydantic schemas
│   │   ├── routers/             # API endpoints (10 routers)
│   │   ├── services/            # Business logic
│   │   └── ai/                  # AI modules
│   │       ├── inference.py     # YOLOv8 crack detection
│   │       ├── geometry.py      # Crack measurement
│   │       ├── severity.py      # Damage severity engine
│   │       ├── xai.py           # XAI visualization
│   │       ├── quality.py       # Image quality checks
│   │       └── preprocessing.py # CLAHE pipeline
│   ├── tests/                   # Test suite
│   ├── storage/                 # Uploads & processed images
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── pages/               # React pages (12 pages)
│   │   ├── components/          # Reusable components
│   │   ├── context/             # Auth context
│   │   └── api/                 # API client
│   └── package.json
├── docker-compose.yml
├── Dockerfile.backend
├── Dockerfile.frontend
└── nginx.conf
```

## AI Model

| Metric | Value |
|--------|-------|
| Architecture | YOLOv8n-seg |
| Dataset | SDNET2018 (Deck, Pavement, Wall) |
| Box Precision | 84.5% |
| Box mAP@50 | 74.5% |
| Mask mAP@50 | 62.1% |
| Pixel IoU | 61.6% |
| Confidence Threshold | 0.25 |

## Limitations

- Pixel-based measurements only (no real-world mm/cm without calibration)
- AI severity is an estimate — cannot determine structural safety
- SDNET2018 model covers concrete surface cracks primarily
- Heuristic damage classification (corrosion, spalling) has higher uncertainty
- Critical findings require qualified engineering review

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `DATABASE_URL` | `postgresql+psycopg2://postgres:postgres@localhost:5432/infrascan_db` | Database connection |
| `SECRET_KEY` | `dev_secret_key_change_me` | JWT signing key |
| `UPLOAD_DIR` | `storage/uploads` | Image upload directory |
| `BLUR_THRESHOLD` | `100.0` | Minimum blur score |
| `MODEL_INPUT_SIZE` | `256` | Preprocessing target size |
| `INFERENCE_CONF_THRESHOLD` | `0.25` | YOLO confidence threshold |

## API Documentation

Run the backend and visit: **http://localhost:8000/docs**

## License

MIT License
