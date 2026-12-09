@echo off
title InfraScan Launcher
echo ======================================================================
echo           INFRASCAN - CIVIL INFRASTRUCTURE AI PLATFORM
echo ======================================================================
echo.

cd /d "%~dp0"
set OPENBLAS_NUM_THREADS=1

echo [1/3] Checking Python virtual environment...
if not exist "backend\venv\Scripts\python.exe" (
    echo [ERROR] Virtual environment not found in backend\venv!
    echo Please run setup first.
    pause
    exit /b 1
)

echo [2/3] Starting Backend API Server (FastAPI on Port 8000)...
start "InfraScan Backend API" cmd /k "cd backend && .\venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"

timeout /t 2 /nobreak >nul

echo [3/3] Starting Frontend Web Client (Vite on Port 5173)...
start "InfraScan Frontend" cmd /k "cd frontend && npm run dev"

timeout /t 2 /nobreak >nul

echo.
echo ======================================================================
echo  InfraScan is now running!
echo  - Frontend UI:  http://localhost:5173
echo  - Backend API:  http://localhost:8000
echo  - API Docs:     http://localhost:8000/docs
echo ======================================================================
echo.
echo Opening InfraScan in your default browser...
start http://localhost:5173
pause
