"""
InfraScan — Milestone Report PDF Generator
Generates Milestone 3 and Milestone 4 academic reports.

Usage:
    cd backend
    pip install reportlab
    python scripts/generate_milestone_reports.py

Output:
    InfraScan_Milestone_3_Report.pdf
    InfraScan_Milestone_4_Report.pdf
"""
import os
from datetime import datetime
from pathlib import Path

try:
    from reportlab.lib import colors
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib.units import inch, mm
    from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY, TA_LEFT
    from reportlab.platypus import (
        SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
        PageBreak, Image as RLImage, HRFlowable,
    )
except ImportError:
    print("reportlab not installed. Run: pip install reportlab")
    exit(1)


PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
OUTPUT_DIR = PROJECT_ROOT


def _styles():
    """Create custom paragraph styles."""
    s = getSampleStyleSheet()
    s.add(ParagraphStyle(
        name='CoverTitle', parent=s['Title'], fontSize=28, leading=34,
        alignment=TA_CENTER, spaceAfter=12, textColor=colors.HexColor('#0f172a'),
    ))
    s.add(ParagraphStyle(
        name='CoverSubtitle', parent=s['Normal'], fontSize=14, leading=18,
        alignment=TA_CENTER, textColor=colors.HexColor('#475569'), spaceAfter=6,
    ))
    s.add(ParagraphStyle(
        name='SectionHeading', parent=s['Heading1'], fontSize=16, leading=20,
        spaceAfter=8, spaceBefore=20, textColor=colors.HexColor('#0f172a'),
        borderPadding=(0, 0, 4, 0),
    ))
    s.add(ParagraphStyle(
        name='SubHeading', parent=s['Heading2'], fontSize=12, leading=16,
        spaceAfter=6, spaceBefore=12, textColor=colors.HexColor('#1e293b'),
    ))
    s.add(ParagraphStyle(
        name='BodyJustified', parent=s['Normal'], fontSize=10, leading=14,
        alignment=TA_JUSTIFY, spaceAfter=8,
    ))
    s.add(ParagraphStyle(
        name='Disclaimer', parent=s['Normal'], fontSize=8, leading=11,
        alignment=TA_JUSTIFY, textColor=colors.HexColor('#6b7280'),
        backColor=colors.HexColor('#fef3c7'), borderPadding=6,
    ))
    s.add(ParagraphStyle(
        name='TableHeader', parent=s['Normal'], fontSize=9, leading=12,
        textColor=colors.white, alignment=TA_CENTER,
    ))
    s.add(ParagraphStyle(
        name='TableCell', parent=s['Normal'], fontSize=9, leading=12,
    ))
    return s


def _header_footer(canvas, doc):
    """Draw header and footer on every page."""
    canvas.saveState()
    # Header line
    canvas.setStrokeColor(colors.HexColor('#0ea5e9'))
    canvas.setLineWidth(1.5)
    canvas.line(40, A4[1] - 40, A4[0] - 40, A4[1] - 40)
    canvas.setFont('Helvetica-Bold', 7)
    canvas.setFillColor(colors.HexColor('#64748b'))
    canvas.drawString(40, A4[1] - 35, 'InfraScan AI — Infrastructure Inspection Platform')
    # Footer
    canvas.setFont('Helvetica', 7)
    canvas.setFillColor(colors.HexColor('#94a3b8'))
    canvas.drawString(40, 25, f'Generated: {datetime.now().strftime("%Y-%m-%d %H:%M")}')
    canvas.drawRightString(A4[0] - 40, 25, f'Page {doc.page}')
    canvas.restoreState()


def _cover_page(elements, styles, milestone_num, title):
    """Add a professional cover page."""
    elements.append(Spacer(1, 2 * inch))
    elements.append(Paragraph('INFRASCAN AI', styles['CoverTitle']))
    elements.append(Paragraph('AI-Powered Crack &amp; Damage Assessment for Civil Infrastructure', styles['CoverSubtitle']))
    elements.append(Spacer(1, 0.5 * inch))
    elements.append(HRFlowable(width='60%', thickness=2, color=colors.HexColor('#0ea5e9')))
    elements.append(Spacer(1, 0.3 * inch))
    elements.append(Paragraph(f'Milestone {milestone_num} Report', styles['CoverTitle']))
    elements.append(Paragraph(title, styles['CoverSubtitle']))
    elements.append(Spacer(1, 0.5 * inch))
    info_data = [
        ['Course', 'B.Tech CSE / AI & ML'],
        ['Date', datetime.now().strftime('%B %d, %Y')],
        ['Platform', 'InfraScan v2.0.0'],
        ['Framework', 'FastAPI + React + YOLOv8'],
    ]
    info_table = Table(info_data, colWidths=[2 * inch, 3 * inch])
    info_table.setStyle(TableStyle([
        ('FONTNAME', (0, 0), (0, -1), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 10),
        ('TEXTCOLOR', (0, 0), (-1, -1), colors.HexColor('#334155')),
        ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
    ]))
    elements.append(info_table)
    elements.append(PageBreak())


def _make_table(data, col_widths=None):
    """Create a styled table."""
    t = Table(data, colWidths=col_widths, repeatRows=1)
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#0f172a')),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, 0), 9),
        ('FONTSIZE', (0, 1), (-1, -1), 8),
        ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#cbd5e1')),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f8fafc')]),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
    ]))
    return t


# ============================================================================
# MILESTONE 3 REPORT
# ============================================================================
def generate_milestone_3():
    """Generate Milestone 3 Report PDF."""
    output_path = str(OUTPUT_DIR / 'InfraScan_Milestone_3_Report.pdf')
    doc = SimpleDocTemplate(output_path, pagesize=A4, leftMargin=40, rightMargin=40, topMargin=55, bottomMargin=45)
    elements = []
    styles = _styles()

    _cover_page(elements, styles, 3, 'Damage Assessment, Advanced AI & Analytics')

    # TABLE OF CONTENTS
    elements.append(Paragraph('Table of Contents', styles['SectionHeading']))
    toc_items = [
        '1. Executive Summary',
        '2. Multi-Class Surface Damage Detection',
        '3. AI Model Architecture & Evaluation',
        '4. Damage Severity Assessment Engine',
        '5. Crack Geometry & Measurement',
        '6. Explainable AI (XAI) Visualization',
        '7. Infrastructure Damage Mapping',
        '8. Historical Inspection Comparison',
        '9. Maintenance Prioritization',
        '10. Role-Specific Dashboards',
        '11. Database Schema Extensions',
        '12. API Endpoints Added',
        '13. Limitations & Disclaimers',
    ]
    for item in toc_items:
        elements.append(Paragraph(item, styles['BodyJustified']))
    elements.append(PageBreak())

    # 1. EXECUTIVE SUMMARY
    elements.append(Paragraph('1. Executive Summary', styles['SectionHeading']))
    elements.append(Paragraph(
        'Milestone 3 extends InfraScan from basic crack detection (M2) to a comprehensive damage assessment platform. '
        'Key additions include multi-class damage classification (with heuristic secondary categories), crack geometry analysis '
        'using computer vision (OpenCV skeleton extraction, PCA orientation, distance transforms), a rule-based severity '
        'assessment engine with 8 scoring rules and explainable outputs, geographic damage mapping with Leaflet.js, '
        'historical inspection comparison, maintenance prioritization workflow, and role-specific dashboards for all five user roles.',
        styles['BodyJustified']))
    elements.append(Spacer(1, 6))

    # 2. MULTI-CLASS DAMAGE DETECTION
    elements.append(Paragraph('2. Multi-Class Surface Damage Detection', styles['SectionHeading']))
    elements.append(Paragraph(
        'The YOLOv8n-seg model is trained on SDNET2018 for binary crack detection (Class 0: crack). '
        'Multi-class damage classification is extended post-inference using image analysis heuristics '
        'applied to HSV color space and texture features.',
        styles['BodyJustified']))

    cat_data = [
        ['Category', 'Detection Method', 'Status'],
        ['Crack', 'YOLOv8 (Class 0)', 'Fully Supported'],
        ['Surface Corrosion', 'HSV color heuristic (rust/orange)', 'Heuristic'],
        ['Water Leakage', 'HSV color heuristic (blue-grey)', 'Heuristic'],
        ['Concrete Spalling', 'Texture variance heuristic', 'Heuristic'],
        ['Exposed Reinforcement', 'Not supported', 'Requires dedicated model'],
        ['Pothole', 'Not supported', 'Requires dedicated model'],
        ['Surface Deformation', 'Not supported', 'Requires dedicated model'],
        ['Delamination', 'Not supported', 'Requires dedicated model'],
        ['Surface Deterioration', 'Not supported', 'Requires dedicated model'],
        ['Material Erosion', 'Not supported', 'Requires dedicated model'],
    ]
    elements.append(_make_table(cat_data, [2 * inch, 2.5 * inch, 2.5 * inch]))
    elements.append(Spacer(1, 8))

    # 3. MODEL ARCHITECTURE
    elements.append(Paragraph('3. AI Model Architecture & Evaluation', styles['SectionHeading']))
    elements.append(Paragraph(
        'The primary model is YOLOv8n-seg (Nano variant, ~3.4M parameters) trained on SDNET2018. '
        'Architecture: CSPDarknet53 backbone, PANet neck, decoupled segmentation head. '
        'Inference input: 640×640 with auto-padding. Framework: PyTorch via Ultralytics SDK.',
        styles['BodyJustified']))

    metrics_data = [
        ['Metric', 'Value'],
        ['Box Precision', '0.845'],
        ['Box Recall', '0.703'],
        ['Box mAP@0.5', '0.745'],
        ['Box mAP@0.5:0.95', '0.553'],
        ['Mask Precision', '0.842'],
        ['Mask Recall', '0.622'],
        ['Mask mAP@0.5', '0.621'],
        ['Mask mAP@0.5:0.95', '0.233'],
        ['Pixel IoU', '0.616'],
    ]
    elements.append(Paragraph('M2 Evaluation Results (SDNET2018 Test Set):', styles['SubHeading']))
    elements.append(_make_table(metrics_data, [3 * inch, 2.5 * inch]))
    elements.append(Spacer(1, 8))

    # 4. SEVERITY ASSESSMENT
    elements.append(Paragraph('4. Damage Severity Assessment Engine', styles['SectionHeading']))
    elements.append(Paragraph(
        'A configurable, rule-based severity scoring engine computes a composite score (0–100) '
        'from 8 weighted rules. Each rule produces an explanation string for transparency.',
        styles['BodyJustified']))

    severity_data = [
        ['Level', 'Label', 'Score Range', 'Priority'],
        ['0', 'No Visible Damage', '0–9', 'Routine Monitoring'],
        ['1', 'Minor Damage', '10–29', 'Low Priority'],
        ['2', 'Moderate Damage', '30–54', 'Medium Priority'],
        ['3', 'Severe Damage', '55–79', 'High Priority'],
        ['4', 'Critical', '80–100', 'Urgent Engineering Review'],
    ]
    elements.append(_make_table(severity_data, [0.6 * inch, 2 * inch, 1.2 * inch, 2.5 * inch]))
    elements.append(Spacer(1, 6))
    elements.append(Paragraph(
        'Scoring rules: (1) Detection confidence (0–20 pts), (2) Coverage ratio (0–25 pts), '
        '(3) High-risk category bonus (+10), (4) Material multiplier (×1.0–1.3), '
        '(5) Importance boost (+5–10), (6) Worsening trend (+8), (7) Multiple defects (+5), '
        '(8) Large crack area (+5). Engineers can override via the API with recorded audit.',
        styles['BodyJustified']))
    elements.append(Spacer(1, 8))

    # 5. CRACK GEOMETRY
    elements.append(Paragraph('5. Crack Geometry & Measurement', styles['SectionHeading']))
    meas_data = [
        ['Measurement', 'Method', 'Unit'],
        ['Crack Length', 'Skeleton path length (Zhang-Suen thinning)', 'pixels (mm if calibrated)'],
        ['Crack Width', 'Distance transform (mean perpendicular)', 'pixels (mm if calibrated)'],
        ['Crack Area', 'Sum of non-zero mask pixels', 'pixels²'],
        ['Orientation', 'PCA on mask coordinates', 'degrees (0–180°)'],
        ['Branching Count', 'Skeleton junction detection', 'count'],
        ['Crack Density', 'crack_area / total_image_area', 'ratio (0–1)'],
    ]
    elements.append(_make_table(meas_data, [1.5 * inch, 2.8 * inch, 2.2 * inch]))
    elements.append(Spacer(1, 6))
    elements.append(Paragraph(
        'Real-world measurements (mm) are ONLY computed when calibration_px_per_mm is provided. '
        'Without calibration, all measurements remain in pixel units. This is clearly documented '
        'in the UI and reports.',
        styles['BodyJustified']))
    elements.append(Spacer(1, 8))

    # 6. XAI
    elements.append(Paragraph('6. Explainable AI (XAI) Visualization', styles['SectionHeading']))
    elements.append(Paragraph(
        'A composite 2×2 panel is generated for each analyzed image: (TL) Original image, '
        '(TR) Detection overlay with segmentation mask and bounding boxes, '
        '(BL) Binary segmentation mask, (BR) Summary panel with severity, categories, '
        'confidence, and measurements. Served via /analysis/images/{id}/xai endpoint.',
        styles['BodyJustified']))
    elements.append(Spacer(1, 8))

    # 7. MAPPING
    elements.append(Paragraph('7. Infrastructure Damage Mapping', styles['SectionHeading']))
    elements.append(Paragraph(
        'Geographic visualization implemented with Leaflet.js and OpenStreetMap tiles. '
        'Features: severity-colored circle markers, severity filter, legend, stats sidebar, '
        'asset detail panel on click, GeoJSON data feed from /dashboard/assets/geospatial endpoint.',
        styles['BodyJustified']))
    elements.append(Spacer(1, 8))

    # 8. HISTORICAL
    elements.append(Paragraph('8. Historical Inspection Comparison', styles['SectionHeading']))
    elements.append(Paragraph(
        'The /history/ API provides asset-level inspection timelines and side-by-side comparison '
        'of two inspections. Comparison includes severity trend (worsening/improving/stable), '
        'crack area change, new and resolved defects. The frontend HistoryPage allows users to '
        'select two inspections from a timeline table and view the comparison.',
        styles['BodyJustified']))
    elements.append(Spacer(1, 8))

    # 9. MAINTENANCE
    elements.append(Paragraph('9. Maintenance Prioritization', styles['SectionHeading']))
    elements.append(Paragraph(
        'Full maintenance task CRUD with 5 priority levels, 4 status stages, assignment, '
        'due dates, follow-up scheduling. Task board with status/priority filtering. '
        'Role-based access: engineers and managers can create/update, admins can delete.',
        styles['BodyJustified']))
    elements.append(Spacer(1, 8))

    # 10. DASHBOARDS
    elements.append(Paragraph('10. Role-Specific Dashboards', styles['SectionHeading']))
    dash_data = [
        ['Role', 'Key Widgets'],
        ['Inspector', 'Assigned/pending/completed inspections, uploaded images, defects found'],
        ['Civil Engineer', 'Analyzed images, severity distribution, pending reviews, avg confidence'],
        ['Manager', 'Assets, inspections, high-priority findings, completion rate, critical alerts'],
        ['Admin', 'Users, assets, inspections, images, predictions, tasks, audit log count'],
        ['Maintenance Engineer', 'Assigned tasks, pending/in-progress/completed counts'],
    ]
    elements.append(_make_table(dash_data, [1.5 * inch, 5 * inch]))
    elements.append(Spacer(1, 8))

    # 11. DB EXTENSIONS
    elements.append(Paragraph('11. Database Schema Extensions', styles['SectionHeading']))
    db_data = [
        ['Table', 'Purpose', 'Key Columns'],
        ['ai_predictions', 'Detection/segmentation results', 'has_crack, confidence, categories, mask paths'],
        ['damage_measurements', 'Crack geometry per prediction', 'length, width, area, orientation, branching'],
        ['severity_assessments', 'Severity rating per prediction', 'level (0-4), score, explanation, review status'],
        ['model_versions', 'AI model registry', 'name, metrics, weight path, is_default'],
        ['maintenance_tasks', 'Work items from inspections', 'title, priority, status, assignment, due date'],
        ['notifications', 'In-app alerts', 'type, level, title, message, read status'],
        ['report_records', 'Generated report metadata', 'format, file path, status'],
    ]
    elements.append(_make_table(db_data, [1.5 * inch, 2.5 * inch, 3 * inch]))
    elements.append(Spacer(1, 8))

    # 12. API ENDPOINTS
    elements.append(Paragraph('12. API Endpoints Added in M3', styles['SectionHeading']))
    api_data = [
        ['Endpoint', 'Method', 'Description'],
        ['/analysis/images/{id}/analyze', 'POST', 'Trigger AI analysis (async)'],
        ['/analysis/images/{id}/results', 'GET', 'Get analysis results'],
        ['/analysis/images/{id}/mask', 'GET', 'Stream segmentation mask'],
        ['/analysis/images/{id}/overlay', 'GET', 'Stream detection overlay'],
        ['/analysis/images/{id}/xai', 'GET', 'Stream XAI panel'],
        ['/analysis/predictions/{id}/severity-override', 'PUT', 'Engineer severity override'],
        ['/analysis/inspections/{id}/summary', 'GET', 'Inspection analysis summary'],
        ['/analysis/models', 'GET', 'List model versions'],
        ['/maintenance', 'GET/POST', 'List/create tasks'],
        ['/maintenance/{id}', 'PUT/DELETE', 'Update/delete task'],
        ['/notifications', 'GET', 'List notifications'],
        ['/notifications/{id}/read', 'PUT', 'Mark read'],
        ['/notifications/read-all', 'PUT', 'Mark all read'],
        ['/dashboard/stats', 'GET', 'Role-specific stats'],
        ['/dashboard/assets/geospatial', 'GET', 'GeoJSON for map'],
        ['/history/assets/{id}/inspections', 'GET', 'Asset inspection history'],
        ['/history/compare', 'GET', 'Compare two inspections'],
    ]
    elements.append(_make_table(api_data, [2.8 * inch, 0.9 * inch, 3 * inch]))
    elements.append(Spacer(1, 8))

    # 13. LIMITATIONS
    elements.append(Paragraph('13. Limitations & Disclaimers', styles['SectionHeading']))
    elements.append(Paragraph(
        'AI-based crack detection is an assistive tool only. It CANNOT determine structural safety '
        'or load-bearing capacity. Critical findings (severity level 4) always recommend qualified '
        'engineering review. Pixel-based measurements are approximations. Multi-class detection beyond '
        '"crack" relies on heuristic analysis. Historical comparison is visual-only without calibrated '
        'image alignment.',
        styles['Disclaimer']))

    doc.build(elements, onFirstPage=_header_footer, onLaterPages=_header_footer)
    print(f"Generated: {output_path}")
    return output_path


# ============================================================================
# MILESTONE 4 REPORT
# ============================================================================
def generate_milestone_4():
    """Generate Milestone 4 Report PDF."""
    output_path = str(OUTPUT_DIR / 'InfraScan_Milestone_4_Report.pdf')
    doc = SimpleDocTemplate(output_path, pagesize=A4, leftMargin=40, rightMargin=40, topMargin=55, bottomMargin=45)
    elements = []
    styles = _styles()

    _cover_page(elements, styles, 4, 'Reporting, Testing, Integration & Deployment')

    # TABLE OF CONTENTS
    elements.append(Paragraph('Table of Contents', styles['SectionHeading']))
    toc_items = [
        '1. Executive Summary',
        '2. Automated Report Generation',
        '3. In-App Notification System',
        '4. Full System Integration',
        '5. Test Suite & Coverage',
        '6. Docker Containerization',
        '7. Documentation Deliverables',
        '8. Frontend Integration Summary',
        '9. Security & Access Control',
        '10. Deployment Guide',
        '11. Known Limitations & Future Work',
    ]
    for item in toc_items:
        elements.append(Paragraph(item, styles['BodyJustified']))
    elements.append(PageBreak())

    # 1. EXECUTIVE SUMMARY
    elements.append(Paragraph('1. Executive Summary', styles['SectionHeading']))
    elements.append(Paragraph(
        'Milestone 4 delivers the final integration of InfraScan, connecting all M3 AI analysis modules '
        'with professional report generation (PDF/CSV/Excel/JSON), an in-app notification system, '
        'comprehensive backend testing (34 tests across 7 files), Docker containerization with Compose, '
        'and 9 documentation files. The system is deployment-ready with all major features integrated '
        'end-to-end.',
        styles['BodyJustified']))
    elements.append(Spacer(1, 8))

    # 2. REPORT GENERATION
    elements.append(Paragraph('2. Automated Report Generation', styles['SectionHeading']))
    elements.append(Paragraph(
        'The report service generates professional inspection reports in four formats.',
        styles['BodyJustified']))

    report_data = [
        ['Format', 'Library', 'Contents'],
        ['PDF', 'ReportLab', 'Cover page, images, tables, severity, measurements, disclaimer, page numbers'],
        ['CSV', 'Python CSV', 'Tabular prediction data with geometry and severity'],
        ['Excel', 'openpyxl', 'Multi-sheet: metadata, predictions, severity, measurements'],
        ['JSON', 'Python JSON', 'Complete machine-readable data export'],
    ]
    elements.append(_make_table(report_data, [1 * inch, 1.3 * inch, 4.5 * inch]))
    elements.append(Spacer(1, 6))
    elements.append(Paragraph(
        'PDF reports include: project branding, inspection metadata, infrastructure details, '
        'original images (embedded when available), AI detection results with confidence scores, '
        'crack measurements, severity assessment with explanation, maintenance priority, '
        'model version, and engineering disclaimer.',
        styles['BodyJustified']))
    elements.append(Spacer(1, 8))

    # 3. NOTIFICATIONS
    elements.append(Paragraph('3. In-App Notification System', styles['SectionHeading']))
    elements.append(Paragraph(
        'The notification system provides real-time in-app alerts via a bell icon in the navbar. '
        'Features: unread count badge, 30-second polling, mark read/all, 10 notification types '
        '(inspection_assigned, inspection_completed, damage_detected, severe_damage, '
        'engineering_review_required, maintenance_task_assigned, report_generated, etc.).',
        styles['BodyJustified']))
    elements.append(Spacer(1, 8))

    # 4. INTEGRATION
    elements.append(Paragraph('4. Full System Integration', styles['SectionHeading']))
    elements.append(Paragraph(
        'All system components are integrated end-to-end:',
        styles['BodyJustified']))
    int_data = [
        ['Flow', 'Components'],
        ['User Auth → JWT', 'Register → Login → Token → Protected routes'],
        ['Asset → Inspection → Upload', 'Create asset → Schedule inspection → Upload images'],
        ['Upload → Preprocess → Analyze', 'Quality check → CLAHE → YOLOv8 → Geometry → Severity'],
        ['Results → Dashboard → Map', 'Predictions → Role dashboards → Geospatial visualization'],
        ['Results → Reports', 'PDF/CSV/Excel/JSON export with AI results'],
        ['Analysis → Notifications', 'Auto-notify on damage detection, severity alerts'],
        ['Analysis → Maintenance', 'Create maintenance tasks from findings'],
        ['History → Comparison', 'Compare inspections over time'],
    ]
    elements.append(_make_table(int_data, [2.5 * inch, 4 * inch]))
    elements.append(Spacer(1, 8))

    # 5. TESTING
    elements.append(Paragraph('5. Test Suite & Coverage', styles['SectionHeading']))
    test_data = [
        ['Test File', 'Tests', 'Category'],
        ['test_auth.py', '5', 'Authentication (login/register)'],
        ['test_assets.py', '5', 'Asset CRUD + RBAC'],
        ['test_inspections.py', '4', 'Inspection workflow'],
        ['test_analysis.py', '5', 'AI analysis + severity override'],
        ['test_notifications.py', '5', 'Notification CRUD'],
        ['test_maintenance.py', '5', 'Maintenance task CRUD + RBAC'],
        ['test_security.py', '5', 'Security & access control'],
        ['TOTAL', '34', ''],
    ]
    elements.append(_make_table(test_data, [2 * inch, 0.8 * inch, 3.5 * inch]))
    elements.append(Spacer(1, 6))
    elements.append(Paragraph(
        'Tests use FastAPI TestClient with in-memory SQLite. Shared fixtures provide '
        'pre-created users (admin, inspector, engineer, manager), JWT tokens, and sample '
        'asset/inspection/image records. Framework: pytest.',
        styles['BodyJustified']))
    elements.append(Spacer(1, 8))

    # 6. DOCKER
    elements.append(Paragraph('6. Docker Containerization', styles['SectionHeading']))
    docker_data = [
        ['Service', 'Image', 'Port', 'Purpose'],
        ['postgres', 'postgres:15-alpine', '5432 (internal)', 'PostgreSQL database'],
        ['backend', 'Python 3.11-slim', '8000 (internal)', 'FastAPI API server'],
        ['frontend', 'Node 20 build + nginx', '80', 'React SPA + API proxy'],
    ]
    elements.append(_make_table(docker_data, [1.2 * inch, 1.8 * inch, 1.2 * inch, 2.5 * inch]))
    elements.append(Spacer(1, 6))
    elements.append(Paragraph(
        'docker-compose.yml includes health checks, volume persistence for database and storage, '
        'and nginx reverse proxy configuration for SPA routing and API path forwarding.',
        styles['BodyJustified']))
    elements.append(Spacer(1, 8))

    # 7. DOCUMENTATION
    elements.append(Paragraph('7. Documentation Deliverables', styles['SectionHeading']))
    doc_data = [
        ['Document', 'Description'],
        ['README.md', 'Project overview, tech stack, quick start, features'],
        ['PROJECT_AUDIT.md', 'Complete audit of existing M1/M2 implementation'],
        ['IMPLEMENTATION_ROADMAP.md', 'Full roadmap with 10 implementation phases'],
        ['PROJECT_ARCHITECTURE.md', 'System architecture, models, routers, pipeline diagrams'],
        ['API_DOCUMENTATION.md', 'All 51 API endpoints with methods and descriptions'],
        ['DATABASE_SCHEMA.md', 'All 12 tables with columns, types, relationships, ER diagram'],
        ['MODEL_DOCUMENTATION.md', 'YOLOv8 architecture, metrics, inference pipeline, severity engine'],
        ['SETUP_GUIDE.md', 'Prerequisites, backend/frontend setup, Docker, troubleshooting'],
        ['USER_GUIDE.md', 'End-user guide for all 5 roles'],
        ['TESTING_REPORT.md', '34 tests documented with descriptions and expected results'],
        ['DEPLOYMENT_GUIDE.md', 'Docker, cloud deployment, HTTPS, monitoring, scaling'],
    ]
    elements.append(_make_table(doc_data, [2.2 * inch, 4.5 * inch]))
    elements.append(Spacer(1, 8))

    # 8. FRONTEND
    elements.append(Paragraph('8. Frontend Integration Summary', styles['SectionHeading']))
    fe_data = [
        ['Page/Component', 'Status', 'Key Features'],
        ['Dashboard.tsx', 'Complete', 'Role-specific stats with real API data'],
        ['MapPage.tsx', 'Complete', 'Leaflet.js with severity markers, filters'],
        ['MaintenancePage.tsx', 'Complete', 'Task board with CRUD, filters'],
        ['HistoryPage.tsx', 'Complete', 'Timeline table, side-by-side comparison'],
        ['ReportPage.tsx', 'Complete', '4-format download, report history'],
        ['InspectionDetail.tsx', 'Updated', 'AIAnalysisPanel + ReportButton integrated'],
        ['AIAnalysisPanel.tsx', 'Complete', 'Per-image analysis trigger, results, XAI tabs'],
        ['ReportButton.tsx', 'Complete', 'Inline report download dropdown'],
        ['NotificationBell.tsx', 'Complete', 'Bell icon, unread badge, polling'],
        ['Navbar.tsx', 'Updated', 'Notifications, Map, Maintenance links'],
        ['client.ts', 'Updated', '12 API namespaces with TypeScript interfaces'],
        ['App.tsx', 'Updated', '14 routes including /map, /maintenance, /history'],
    ]
    elements.append(_make_table(fe_data, [2 * inch, 1 * inch, 3.5 * inch]))
    elements.append(Spacer(1, 8))

    # 9. SECURITY
    elements.append(Paragraph('9. Security & Access Control', styles['SectionHeading']))
    sec_data = [
        ['Feature', 'Implementation'],
        ['Password Hashing', 'bcrypt via passlib'],
        ['Authentication', 'JWT Bearer tokens (HS256)'],
        ['Authorization', 'Role-based access control (5 roles)'],
        ['CORS', 'Whitelist-based origins'],
        ['Audit Logging', 'audit_logs table for action tracking'],
        ['Input Validation', 'Pydantic models + FastAPI Query validators'],
        ['SQL Injection', 'SQLAlchemy ORM (parameterized queries)'],
        ['Secrets', 'Environment variables (.env), never hardcoded'],
    ]
    elements.append(_make_table(sec_data, [2 * inch, 4.5 * inch]))
    elements.append(Spacer(1, 8))

    # 10. DEPLOYMENT
    elements.append(Paragraph('10. Deployment Guide Summary', styles['SectionHeading']))
    elements.append(Paragraph(
        'The application is containerized with Docker Compose for one-command deployment. '
        'Production guide covers AWS (ECS/RDS), Azure (ACI/PostgreSQL), GCP (Cloud Run/Cloud SQL), '
        'HTTPS with Let\'s Encrypt, database backups, monitoring with Prometheus/Grafana, '
        'and scaling considerations (Gunicorn workers, connection pooling, read replicas).',
        styles['BodyJustified']))
    elements.append(Spacer(1, 8))

    # 11. LIMITATIONS
    elements.append(Paragraph('11. Known Limitations & Future Work', styles['SectionHeading']))
    elements.append(Paragraph(
        '<b>Limitations:</b> (1) Multi-class detection beyond "crack" is heuristic-based. '
        '(2) No GPU acceleration configured by default. (3) No email notifications (in-app only). '
        '(4) Historical comparison is visual-only without calibrated image alignment. '
        '(5) Measurements are pixel-based unless calibration is provided. '
        '(6) Frontend E2E tests not yet implemented.',
        styles['BodyJustified']))
    elements.append(Spacer(1, 6))
    elements.append(Paragraph(
        '<b>Future Work:</b> (1) Fine-tune on multi-class datasets (CODEBRIM, RDD2022). '
        '(2) Implement Grad-CAM attention maps. (3) Add email/SMS notification channels. '
        '(4) Cypress/Playwright E2E testing. (5) Alembic database migrations. '
        '(6) Kubernetes deployment manifests. (7) Real-time WebSocket notifications.',
        styles['BodyJustified']))
    elements.append(Spacer(1, 12))

    # DISCLAIMER
    elements.append(Paragraph(
        'ENGINEERING DISCLAIMER: InfraScan AI is an assistive tool designed to support professional '
        'engineering judgment. It cannot determine structural safety, load-bearing capacity, or '
        'subsurface conditions. All critical findings must be reviewed by a qualified structural '
        'engineer before action is taken. The developers and operators of this system accept no '
        'liability for decisions made based on AI-generated assessments.',
        styles['Disclaimer']))

    doc.build(elements, onFirstPage=_header_footer, onLaterPages=_header_footer)
    print(f"Generated: {output_path}")
    return output_path


# ============================================================================
if __name__ == '__main__':
    print("=" * 60)
    print("InfraScan — Milestone Report Generator")
    print("=" * 60)
    p3 = generate_milestone_3()
    p4 = generate_milestone_4()
    print()
    print("Reports generated successfully:")
    print(f"  Milestone 3: {p3}")
    print(f"  Milestone 4: {p4}")
