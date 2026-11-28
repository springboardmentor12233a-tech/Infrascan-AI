# InfraScan AI — Setup Guide

This guide walks you through every step needed to get InfraScan AI running, from a fresh machine to a fully operational system.

---

## Table of Contents

1. [Prerequisites](#1-prerequisites)
2. [Clone the Repository](#2-clone-the-repository)
3. [Backend Setup (Local)](#3-backend-setup-local)
4. [Frontend Setup (Local)](#4-frontend-setup-local)
5. [Docker Setup (Recommended)](#5-docker-setup-recommended)
6. [AI Model Setup](#6-ai-model-setup)
7. [First Login & Admin Account](#7-first-login--admin-account)
8. [Troubleshooting](#8-troubleshooting)

---

## 1. Prerequisites

Install the following tools before continuing.

### Required

| Tool | Minimum Version | Download |
|------|----------------|----------|
| **Python** | 3.11 | https://www.python.org/downloads/ |
| **Node.js** | 20 LTS | https://nodejs.org/ |
| **PostgreSQL** | 15 | https://www.postgresql.org/download/ |
| **Git** | 2.x | https://git-scm.com/ |

### For Docker Setup (Alternative)

| Tool | Minimum Version | Download |
|------|----------------|----------|
| **Docker Desktop** | 24+ | https://www.docker.com/products/docker-desktop/ |
| **Docker Compose** | v2.20+ | bundled with Docker Desktop |

### Verify Installations

```bash
python --version        # Python 3.11.x
node --version          # v20.x.x
npm --version           # 10.x.x
psql --version          # psql (PostgreSQL) 15.x
docker --version        # Docker version 24.x
docker compose version  # Docker Compose version v2.x
```

---

## 2. Clone the Repository

```bash
git clone https://github.com/your-org/infrascan-ai.git
cd infrascan-ai
```

> **Windows users**: Use **Git Bash**, **PowerShell**, or **Windows Terminal**. Avoid the legacy `cmd.exe`.

---

## 3. Backend Setup (Local)

### 3.1 Create a Virtual Environment

```bash
cd backend

# Create the venv
python -m venv venv

# Activate it
# Windows (PowerShell)
.\venv\Scripts\Activate.ps1
# Windows (Git Bash / cmd)
venv\Scripts\activate
# macOS / Linux
source venv/bin/activate
```

You should see `(venv)` in your prompt.

### 3.2 Install Python Dependencies

PyTorch must be installed first with the CPU-only index to avoid downloading a 2 GB CUDA build:

```bash
pip install --upgrade pip
pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements.txt
```

> **Note**: `torch` + `torchvision` are listed in `requirements.txt` without an index URL for maximum compatibility, but installing them separately first with the CPU index avoids accidental CUDA downloads.

### 3.3 Configure Environment Variables

```bash
# From the project root
cp .env.example .env
```

Open `.env` and fill in the required values:

```dotenv
# Database
DATABASE_URL=postgresql://infrascan_user:your_password@localhost:5432/infrascan

# JWT Authentication
SECRET_KEY=your-very-long-random-secret-key-at-least-32-characters
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60

# AI Model
YOLO_WEIGHTS_PATH=backend/models/best.pt
YOLO_CONFIDENCE_THRESHOLD=0.25

# Storage
STORAGE_BASE_PATH=backend/storage

# App
ENVIRONMENT=development
LOG_LEVEL=INFO
```

Generate a secure `SECRET_KEY`:
```bash
python -c "import secrets; print(secrets.token_hex(32))"
```

### 3.4 Create the PostgreSQL Database

```bash
# Using psql CLI
psql -U postgres -c "CREATE USER infrascan_user WITH PASSWORD 'your_password';"
psql -U postgres -c "CREATE DATABASE infrascan OWNER infrascan_user;"
psql -U postgres -c "GRANT ALL PRIVILEGES ON DATABASE infrascan TO infrascan_user;"
```

Or use **pgAdmin** / **DBeaver** to create the database graphically.

### 3.5 Create Storage Directories

```bash
# From the project root
mkdir -p backend/storage/uploads
mkdir -p backend/storage/processed
mkdir -p backend/storage/ai_results
mkdir -p backend/models
```

### 3.6 Start the Backend Server

```bash
# From the project root (not inside backend/)
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

The API will:
1. Auto-create all database tables via SQLAlchemy on startup
2. Seed the default YOLOv8 model version record
3. Be available at **http://localhost:8000**
4. Serve interactive docs at **http://localhost:8000/docs**

---

## 4. Frontend Setup (Local)

Open a **new terminal** (keep the backend running).

```bash
cd frontend
npm install
npm run dev
```

Vite will start a development server at **http://localhost:5173**.

> The frontend proxies API calls to `http://localhost:8000`. If your backend runs on a different port, edit `vite.config.ts`.

### Available Scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Start development server with HMR |
| `npm run build` | Type-check and produce production bundle |
| `npm run preview` | Serve the production bundle locally |
| `npm run lint` | Run oxlint |

---

## 5. Docker Setup (Recommended)

Docker Compose runs PostgreSQL, the FastAPI backend, and the nginx-served React frontend as a single stack — no manual dependency installation needed.

### 5.1 Prepare the Environment File

```bash
# From the project root
cp .env.example .env
```

Edit `.env` with **strong production values** for:
- `POSTGRES_PASSWORD`
- `SECRET_KEY`

### 5.2 Place the AI Model Weights

```bash
mkdir -p backend/models
cp /path/to/your/best.pt backend/models/best.pt
```

Update `YOLO_WEIGHTS_PATH=/app/backend/models/best.pt` in `.env`.

### 5.3 Build and Start the Stack

```bash
# Build images and start all services in the background
docker compose up --build -d
```

First build takes ~5–10 minutes (PyTorch + npm install). Subsequent builds use layer cache and are much faster.

### 5.4 Check Service Health

```bash
# View running containers and their health status
docker compose ps

# Stream logs from all services
docker compose logs -f

# Backend logs only
docker compose logs -f backend

# Check the health endpoint
curl http://localhost:8000/health
```

### 5.5 Access the Application

| Service | URL |
|---------|-----|
| Frontend | http://localhost |
| API Docs | http://localhost/api/docs |
| Direct backend (if port exposed) | http://localhost:8000/docs |

### 5.6 Useful Docker Commands

```bash
# Stop the stack (data persists)
docker compose down

# Stop and remove all data volumes (clean slate)
docker compose down -v

# Rebuild only the backend image
docker compose up --build -d backend

# Access a running container's shell
docker compose exec backend bash
docker compose exec postgres psql -U infrascan_user -d infrascan

# View container resource usage
docker stats
```

---

## 6. AI Model Setup

The AI crack-detection engine requires a trained YOLOv8 segmentation weight file (`.pt`).

### 6.1 Obtain the Weight File

The M2 evaluation used `YOLOv8n-seg` trained on **SDNET2018**. You may:

- **Use a pre-trained weight** supplied with this project (see project releases).
- **Train your own** using the Ultralytics CLI:
  ```bash
  yolo segment train \
    model=yolov8n-seg.pt \
    data=sdnet2018.yaml \
    epochs=100 \
    imgsz=640
  ```
  The best checkpoint is saved to `runs/segment/trainX/weights/best.pt`.

### 6.2 Place the Weight File

```
infrascan-ai/
└── backend/
    └── models/
        └── best.pt   ← place it here
```

### 6.3 Configure the Path

In `.env`:

```dotenv
# Local development
YOLO_WEIGHTS_PATH=backend/models/best.pt

# Docker container (absolute path inside container)
YOLO_WEIGHTS_PATH=/app/backend/models/best.pt
```

### 6.4 Verify Model Loading

After starting the backend, check the logs:

```bash
# Local
# Look for "Seeded default model version record (YOLOv8n-seg M2)." in stdout

# Docker
docker compose logs backend | grep -i "model\|yolo\|weight"
```

If the weights file is missing, the backend will still start but AI analysis endpoints will return a `503 Service Unavailable` with an appropriate error message.

### 6.5 Supported Model Formats

| Format | Extension | Notes |
|--------|-----------|-------|
| PyTorch | `.pt` | Default, recommended |
| ONNX | `.onnx` | Requires `ultralytics[onnx]` |
| TorchScript | `.torchscript` | For production serving |

---

## 7. First Login & Admin Account

The application has no default admin user — you must create one via the API.

### 7.1 Register the First User

```bash
curl -X POST http://localhost:8000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@example.com",
    "password": "SecurePassword123!",
    "full_name": "System Administrator"
  }'
```

Or use the Swagger UI at `/docs` → **POST /auth/register**.

### 7.2 Promote to Admin Role

New users are created with the `inspector` role by default. Promote via SQL:

```sql
-- Connect to the database
-- Local: psql -U infrascan_user -d infrascan
-- Docker: docker compose exec postgres psql -U infrascan_user -d infrascan

UPDATE users
SET role = 'admin'
WHERE email = 'admin@example.com';
```

### 7.3 Log In

```bash
curl -X POST http://localhost:8000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@example.com",
    "password": "SecurePassword123!"
  }'
```

The response contains an `access_token` (JWT Bearer token). Use it in subsequent requests:

```bash
curl -H "Authorization: Bearer <access_token>" \
  http://localhost:8000/users/me
```

---

## 8. Troubleshooting

### ❌ `psycopg2.OperationalError: could not connect to server`

- Ensure PostgreSQL is running: `pg_ctl status` or `systemctl status postgresql`
- Verify `DATABASE_URL` in `.env` matches your database credentials
- Check the host: use `localhost` for local dev, `postgres` for Docker

### ❌ `ModuleNotFoundError: No module named 'app'`

- Make sure you start uvicorn from the **project root** (not from inside `backend/`):
  ```bash
  # Correct (from project root)
  uvicorn app.main:app --reload
  ```
- Verify `PYTHONPATH` includes the project root (set automatically in Docker via `ENV PYTHONPATH=/app`)

### ❌ `cv2.error` / OpenCV import fails in Docker

- The `Dockerfile.backend` installs `libgl1` and `libglib2.0-0` — these are required by OpenCV. Rebuild the image: `docker compose up --build -d backend`

### ❌ PyTorch/CUDA version mismatch

- The project uses **CPU-only PyTorch** (`--index-url https://download.pytorch.org/whl/cpu`).
- If you accidentally installed a CUDA build, uninstall and reinstall:
  ```bash
  pip uninstall torch torchvision
  pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
  ```

### ❌ Frontend shows blank page or API calls fail (CORS)

- Local dev: ensure the backend is running on port 8000 and the frontend on 5173.
- Docker: the frontend accesses the backend via nginx proxy (`/api/` → `http://backend:8000/`). Verify nginx is running: `docker compose ps frontend`.

### ❌ `npm run build` fails (TypeScript errors)

```bash
cd frontend
npm run lint      # check for linting issues
npx tsc --noEmit  # check for type errors
```

### ❌ Docker build fails: `no space left on device`

```bash
# Remove unused images, containers and build cache
docker system prune -af
docker volume prune -f
```

### ❌ Model not loading — `FileNotFoundError` for `.pt` file

- Verify the file exists at the path specified in `YOLO_WEIGHTS_PATH`.
- In Docker, confirm the `model_weights` volume contains your `.pt` file:
  ```bash
  docker compose exec backend ls -lh /app/backend/models/
  ```

### ❌ Port 80 already in use

```bash
# Find what is using port 80
# Windows
netstat -ano | findstr :80
# macOS / Linux
lsof -i :80

# Change the host port in docker-compose.yml
ports:
  - "8080:80"   # access at http://localhost:8080
```

---

## 🆘 Getting Help

- **API Docs**: http://localhost:8000/docs
- **GitHub Issues**: https://github.com/your-org/infrascan-ai/issues
- **Logs**: `docker compose logs -f` or uvicorn stdout

---

*Last updated: November 2026*
