@echo off
echo ============================================================
echo InfraScan — Generating Milestone Reports
echo ============================================================
echo.
echo Step 1: Installing reportlab...
pip install reportlab >nul 2>&1
echo Done.
echo.
echo Step 2: Generating PDFs...
cd /d "%~dp0"
python backend\scripts\generate_complete_reports.py
echo.
echo ============================================================
echo Check the reports\ folder for the PDF files.
echo ============================================================
pause
