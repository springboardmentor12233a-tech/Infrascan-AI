# InfraScan — Cloud Deployment Guide (AWS & Microsoft Azure)

This guide documents the procedures for deploying **InfraScan** to cloud environments in compliance with **Module 22 & Expected Outcome 20** of the InfraScan specification.

---

## 1. System Architecture in the Cloud

```
[ Internet / Field Engineers ]
              │
              ▼
[ AWS ALB / Azure Application Gateway ] (HTTPS / SSL Termination)
              │
      ┌───────┴───────┐
      ▼               ▼
[ Frontend Container ] [ Backend Container (FastAPI) ]
  (Nginx SPA :80)        (Uvicorn ASGI :8000)
                              │
          ┌───────────────────┼───────────────────┐
          ▼                   ▼                   ▼
  [ Cloud Database ]   [ S3 / Blob Storage ]  [ Worker / GPU ]
  PostgreSQL 15 RDS    Inspection Images      ONNX/PyTorch Runtime
```

---

## 2. Amazon Web Services (AWS) Deployment

### Prerequisites
- AWS CLI configured with administrator privileges (`aws configure`).
- Docker installed and daemon running.
- Amazon ECR repositories: `infrascan-backend` and `infrascan-frontend`.
- Amazon RDS for PostgreSQL 15 instance.

### Automated Script Execution
Run the automated deployment script:
```powershell
set AWS_ACCOUNT_ID=123456789012
set AWS_REGION=us-east-1
.\deploy_aws.bat
```

### AWS ECS Fargate Service Configuration
1. Create ECS Task Definition `infrascan-task` with containers:
   - `infrascan-backend`: Port 8000, Environment variables:
     ```env
     DATABASE_URL=postgresql://dbadmin:<password>@infrascan-rds.xxxx.us-east-1.rds.amazonaws.com:5432/infrascan
     SECRET_KEY=<your-production-secret-key>
     ENVIRONMENT=production
     ```
   - `infrascan-frontend`: Port 80, reverse proxies `/api` to `backend:8000`.
2. Launch Service in VPC with Application Load Balancer (ALB).

---

## 3. Microsoft Azure Deployment

### Prerequisites
- Azure CLI authenticated (`az login`).
- Azure Resource Group: `InfraScan-RG`.
- Azure Container Registry: `infrascanacr`.
- Azure Database for PostgreSQL Flexible Server.

### Automated Script Execution
```powershell
set AZURE_ACR_NAME=infrascanacr
set AZURE_RESOURCE_GROUP=InfraScan-RG
.\deploy_azure.bat
```

### Azure Container Apps Deployment
```bash
az containerapp create \
  --name infrascan-backend \
  --resource-group InfraScan-RG \
  --environment infrascan-env \
  --image infrascanacr.azurecr.io/infrascan-backend:latest \
  --target-port 8000 \
  --ingress external \
  --env-vars \
    DATABASE_URL=postgresql://psqladmin:<pwd>@infrascan-psql.postgres.database.azure.com:5432/infrascan \
    SECRET_KEY=<your-secret-key> \
    ENVIRONMENT=production
```

---

## 4. Local Container Verification (Docker Compose)

To verify complete containerization locally before cloud push:
```bash
docker-compose up --build
```
- Frontend UI: `http://localhost:5173`
- Backend API Docs: `http://localhost:8000/docs`
- PostgreSQL Database: `localhost:5432`
