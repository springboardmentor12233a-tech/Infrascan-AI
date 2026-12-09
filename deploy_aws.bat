@echo off
REM ==============================================================================
REM InfraScan Cloud Deployment Automation Script for Amazon Web Services (AWS)
REM Deploys InfraScan to AWS Elastic Container Service (ECS) or AWS App Runner
REM ==============================================================================

echo ========================================================
echo       InfraScan AWS Cloud Deployment Pipeline
echo ========================================================
echo.

IF "%AWS_REGION%"=="" SET AWS_REGION=us-east-1
IF "%AWS_ACCOUNT_ID%"=="" (
    echo [ERROR] Please set AWS_ACCOUNT_ID before running deployment.
    echo Example: set AWS_ACCOUNT_ID=123456789012
    exit /b 1
)

SET ECR_REGISTRY=%AWS_ACCOUNT_ID%.dkr.ecr.%AWS_REGION%.amazonaws.com

echo [*] Authenticating Docker with Amazon ECR in %AWS_REGION%...
aws ecr get-login-password --region %AWS_REGION% | docker login --username AWS --password-stdin %ECR_REGISTRY%
IF %ERRORLEVEL% NEQ 0 (
    echo [ERROR] ECR Login failed. Ensure AWS CLI is configured with valid credentials.
    exit /b 1
)

echo [*] Building and tagging Backend image...
docker build -t infrascan-backend:latest -f backend/Dockerfile .
docker tag infrascan-backend:latest %ECR_REGISTRY%/infrascan-backend:latest

echo [*] Building and tagging Frontend image...
docker build -t infrascan-frontend:latest -f frontend/Dockerfile ./frontend
docker tag infrascan-frontend:latest %ECR_REGISTRY%/infrascan-frontend:latest

echo [*] Pushing images to Amazon ECR...
docker push %ECR_REGISTRY%/infrascan-backend:latest
docker push %ECR_REGISTRY%/infrascan-frontend:latest

echo.
echo ========================================================
echo   [SUCCESS] Images successfully pushed to Amazon ECR!
echo   Deploy to AWS ECS via:
echo     aws ecs update-service --cluster infrascan-cluster --service infrascan-svc --force-new-deployment
echo ========================================================
