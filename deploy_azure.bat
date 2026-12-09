@echo off
REM ==============================================================================
REM InfraScan Cloud Deployment Automation Script for Microsoft Azure
REM Deploys InfraScan to Azure Container Apps or Azure App Service
REM ==============================================================================

echo ========================================================
echo       InfraScan Azure Cloud Deployment Pipeline
echo ========================================================
echo.

IF "%AZURE_RESOURCE_GROUP%"=="" SET AZURE_RESOURCE_GROUP=InfraScan-RG
IF "%AZURE_ACR_NAME%"=="" (
    echo [ERROR] Please set AZURE_ACR_NAME before running deployment.
    echo Example: set AZURE_ACR_NAME=infrascanacr
    exit /b 1
)

echo [*] Authenticating with Azure Container Registry (ACR)...
az acr login --name %AZURE_ACR_NAME%
IF %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Azure ACR Login failed. Ensure Azure CLI is logged in ('az login').
    exit /b 1
)

SET ACR_LOGIN_SERVER=%AZURE_ACR_NAME%.azurecr.io

echo [*] Building and tagging Backend image...
docker build -t infrascan-backend:latest -f backend/Dockerfile .
docker tag infrascan-backend:latest %ACR_LOGIN_SERVER%/infrascan-backend:latest

echo [*] Building and tagging Frontend image...
docker build -t infrascan-frontend:latest -f frontend/Dockerfile ./frontend
docker tag infrascan-frontend:latest %ACR_LOGIN_SERVER%/infrascan-frontend:latest

echo [*] Pushing images to Azure Container Registry...
docker push %ACR_LOGIN_SERVER%/infrascan-backend:latest
docker push %ACR_LOGIN_SERVER%/infrascan-frontend:latest

echo.
echo ========================================================
echo   [SUCCESS] Images pushed to Azure ACR!
echo   Update Azure Container App:
echo     az containerapp update --name infrascan-app --resource-group %AZURE_RESOURCE_GROUP% --image %ACR_LOGIN_SERVER%/infrascan-backend:latest
echo ========================================================
