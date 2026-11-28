# InfraScan AI — Deployment Guide

This guide covers deployment options from local Docker Compose to cloud production environments.

---

## 1. Prerequisites

| Requirement | Version | Purpose |
|---|---|---|
| **Docker** | 20.10+ | Container runtime |
| **Docker Compose** | 2.0+ | Multi-container orchestration |
| **Git** | 2.30+ | Source code management |
| **Domain (optional)** | — | For HTTPS/production deployment |
| **SSL Certificate (optional)** | — | Let's Encrypt or CA-issued |

---

## 2. Docker Deployment (Recommended)

### 2.1 Architecture

```mermaid
flowchart LR
    User["Browser"] --> Nginx["Nginx (Frontend)"]
    Nginx -->|"/api/*"| Backend["FastAPI Backend"]
    Backend --> PostgreSQL["PostgreSQL 15"]
    Backend --> Storage["Volume: storage/"]
```

### 2.2 Docker Compose Setup

The project includes three containers:

| Service | Image | Port | Purpose |
|---|---|---|---|
| `postgres` | `postgres:15-alpine` | 5432 (internal) | Database |
| `backend` | Custom (Python 3.11-slim) | 8000 (internal) | FastAPI API server |
| `frontend` | Custom (Node 20 build + nginx) | 80 | React SPA + API proxy |

### 2.3 Quick Start

```bash
# 1. Clone the repository
git clone <repo-url>
cd Infrascan-AI

# 2. Create environment file
cp backend/.env.example backend/.env
# Edit backend/.env with your settings:
#   DATABASE_URL=postgresql://infrascan:infrascan_secret@postgres:5432/infrascan_db
#   SECRET_KEY=<generate-a-long-random-string>
#   AI_MODEL_PATH=models/best.pt

# 3. Build and start
docker-compose up --build -d

# 4. Check status
docker-compose ps
docker-compose logs -f backend

# 5. Access the application
# Frontend: http://localhost
# API Docs: http://localhost/api/docs
```

### 2.4 Docker Compose File Structure

```yaml
# docker-compose.yml (included in project)
services:
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: infrascan_db
      POSTGRES_USER: infrascan
      POSTGRES_PASSWORD: infrascan_secret
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U infrascan"]
      interval: 10s

  backend:
    build:
      context: .
      dockerfile: Dockerfile.backend
    env_file: backend/.env
    volumes:
      - storage_data:/app/storage
    depends_on:
      postgres:
        condition: service_healthy
    healthcheck:
      test: ["CMD", "python", "-c", "import urllib.request; urllib.request.urlopen('http://localhost:8000/health')"]

  frontend:
    build:
      context: .
      dockerfile: Dockerfile.frontend
    ports:
      - "80:80"
    depends_on:
      - backend

volumes:
  pgdata:
  storage_data:
```

### 2.5 Volume Management

| Volume | Mount Point | Contents |
|---|---|---|
| `pgdata` | `/var/lib/postgresql/data` | PostgreSQL database files |
| `storage_data` | `/app/storage` | Uploaded images, masks, overlays, XAI panels, reports |

### 2.6 Health Checks

- **PostgreSQL**: `pg_isready` every 10 seconds.
- **Backend**: HTTP check to `/health` endpoint.
- **Frontend**: Nginx built-in process check.

---

## 3. Environment Variables

### Backend Configuration

| Variable | Required | Default | Description |
|---|---|---|---|
| `DATABASE_URL` | Yes | — | PostgreSQL connection string |
| `SECRET_KEY` | Yes | — | JWT signing key (min 32 chars) |
| `ALGORITHM` | No | `HS256` | JWT algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No | `1440` | Token expiry (24h) |
| `AI_MODEL_PATH` | No | `models/best.pt` | Path to YOLO weights |
| `UPLOAD_DIR` | No | `storage/uploads` | Image upload directory |
| `RESULTS_DIR` | No | `storage/results` | AI results output directory |
| `REPORTS_DIR` | No | `storage/reports` | Generated reports directory |
| `MAX_IMAGE_SIZE_MB` | No | `15` | Max upload file size |

### Security Best Practices

> [!CAUTION]
> - **Never** commit `.env` files to version control.
> - **Always** use a strong, random `SECRET_KEY` in production. Generate one with: `python -c "import secrets; print(secrets.token_urlsafe(64))"`.
> - **Never** use default database passwords in production.
> - Rotate the `SECRET_KEY` periodically (invalidates all JWT tokens).

---

## 4. Production Deployment

### 4.1 Cloud Platforms

#### AWS Deployment

| Component | AWS Service |
|---|---|
| **Containers** | ECS Fargate / EC2 with Docker |
| **Database** | RDS PostgreSQL |
| **Storage** | EBS volumes or S3 (for images) |
| **Load Balancer** | ALB (Application Load Balancer) |
| **SSL** | ACM (AWS Certificate Manager) |
| **Domain** | Route 53 |

#### Azure Deployment

| Component | Azure Service |
|---|---|
| **Containers** | Azure Container Instances / AKS |
| **Database** | Azure Database for PostgreSQL |
| **Storage** | Azure Blob Storage |
| **Load Balancer** | Azure Application Gateway |
| **SSL** | Azure CDN / Let's Encrypt |
| **Domain** | Azure DNS |

#### Google Cloud Deployment

| Component | GCP Service |
|---|---|
| **Containers** | Cloud Run / GKE |
| **Database** | Cloud SQL for PostgreSQL |
| **Storage** | Cloud Storage |
| **Load Balancer** | Cloud Load Balancing |
| **SSL** | Managed Certificates |
| **Domain** | Cloud DNS |

### 4.2 HTTPS Configuration

For production, add an HTTPS layer. With a reverse proxy (Nginx or cloud load balancer):

```nginx
# nginx production config additions
server {
    listen 443 ssl http2;
    server_name your-domain.com;

    ssl_certificate     /etc/ssl/certs/fullchain.pem;
    ssl_certificate_key /etc/ssl/private/privkey.pem;
    ssl_protocols       TLSv1.2 TLSv1.3;

    location / {
        root /usr/share/nginx/html;
        try_files $uri /index.html;
    }

    location /api/ {
        proxy_pass http://backend:8000/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

server {
    listen 80;
    server_name your-domain.com;
    return 301 https://$host$request_uri;
}
```

### 4.3 Database Backups

```bash
# Automated PostgreSQL backup
docker exec infrascan-postgres pg_dump -U infrascan infrascan_db > backup_$(date +%Y%m%d).sql

# Restore from backup
docker exec -i infrascan-postgres psql -U infrascan infrascan_db < backup_20261128.sql
```

---

## 5. Monitoring & Logging

### 5.1 Application Logs

```bash
# View backend logs
docker-compose logs -f backend

# View all service logs
docker-compose logs -f

# Backend log format: Python logging with ISO timestamps
```

### 5.2 Health Check Endpoints

| Endpoint | Method | Description |
|---|---|---|
| `GET /health` | Public | Returns `{"status": "healthy"}` |
| `GET /docs` | Public | Swagger API documentation |
| `GET /redoc` | Public | ReDoc API documentation |

### 5.3 Recommended Monitoring Stack

For production monitoring, consider:

| Tool | Purpose |
|---|---|
| **Prometheus** | Metrics collection |
| **Grafana** | Dashboard visualization |
| **Loki** | Log aggregation |
| **Sentry** | Error tracking |
| **Uptime Robot** | External health monitoring |

---

## 6. Scaling Considerations

### 6.1 Backend Scaling

- **Uvicorn Workers**: Increase workers for multi-core utilization:
  ```dockerfile
  CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "4"]
  ```
- **Gunicorn**: Use Gunicorn as a process manager:
  ```dockerfile
  CMD ["gunicorn", "app.main:app", "-w", "4", "-k", "uvicorn.workers.UvicornWorker", "--bind", "0.0.0.0:8000"]
  ```

### 6.2 Database Scaling

- Use **connection pooling** (PgBouncer or SQLAlchemy's built-in pool).
- Configure `pool_size` and `max_overflow` in SQLAlchemy engine.
- For read-heavy workloads, add **read replicas**.

### 6.3 AI Inference Scaling

- If GPU is available, configure PyTorch with CUDA.
- For CPU inference, the YOLOv8 Nano model (~3.4M params) handles ~10–20 images/minute on a modern CPU.
- Consider a separate **inference worker** for high-throughput scenarios.

---

## 7. Maintenance Procedures

### 7.1 Database Migrations

Currently using `Base.metadata.create_all()` for auto-schema creation. For production:

```bash
# Install Alembic (optional, for migrations)
pip install alembic
alembic init alembic
alembic revision --autogenerate -m "initial schema"
alembic upgrade head
```

### 7.2 Updating the Application

```bash
# Pull latest code
git pull origin main

# Rebuild and restart
docker-compose down
docker-compose up --build -d

# Verify health
docker-compose ps
curl http://localhost/api/health
```

### 7.3 Storage Cleanup

```bash
# Check disk usage
docker exec infrascan-backend du -sh /app/storage/*

# Clean old reports (older than 90 days)
docker exec infrascan-backend find /app/storage/reports -mtime +90 -delete
```

---

## 8. Troubleshooting

### Common Issues

| Issue | Cause | Solution |
|---|---|---|
| Backend won't start | DATABASE_URL incorrect | Check `.env` and verify PostgreSQL is running |
| 502 Bad Gateway | Backend not ready | Wait for health check, check `docker-compose logs backend` |
| AI analysis timeout | Large image or slow CPU | Reduce image size or increase timeout |
| Upload fails | File too large | Increase `MAX_IMAGE_SIZE_MB` in `.env` |
| JWT token expired | Token TTL exceeded | Re-login; adjust `ACCESS_TOKEN_EXPIRE_MINUTES` |
| Model not found | Weight file missing | Download trained weights or use pretrained fallback |

### Debug Mode

For development debugging:
```bash
# Run backend directly (not Docker)
cd backend
uvicorn app.main:app --reload --port 8000

# Run frontend dev server
cd frontend
npm run dev
```
