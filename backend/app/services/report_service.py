"""
Report Generation Service
Generates PDF, CSV, Excel, and JSON inspection reports.
"""
import json
import logging
from datetime import datetime
from io import BytesIO
from pathlib import Path
from typing import Optional

from sqlalchemy.orm import Session

from app.config import settings
from app.models.inspection import Inspection
from app.models.image import Image as ImageModel
from app.models.ai_prediction import AIPrediction
from app.models.damage_measurement import DamageMeasurement
from app.models.severity_assessment import SeverityAssessment
from app.models.maintenance_task import MaintenanceTask
from app.models.report_record import ReportRecord
from app.models.asset import InfrastructureAsset
from app.models.user import User

logger = logging.getLogger(__name__)


def _get_report_data(inspection_id: int, db: Session) -> dict:
    """Collect all data needed for the report."""
    insp = db.query(Inspection).filter(Inspection.inspection_id == inspection_id).first()
    if not insp:
        raise ValueError(f"Inspection {inspection_id} not found")

    asset = db.query(InfrastructureAsset).filter(InfrastructureAsset.asset_id == insp.asset_id).first()
    inspector = db.query(User).filter(User.user_id == insp.inspector_id).first()
    images = db.query(ImageModel).filter(ImageModel.inspection_id == inspection_id).all()
    img_ids = [img.image_id for img in images]

    predictions = []
    if img_ids:
        predictions = db.query(AIPrediction).filter(
            AIPrediction.image_id.in_(img_ids),
            AIPrediction.status == "completed",
        ).all()

    pred_ids = [p.prediction_id for p in predictions]
    measurements = db.query(DamageMeasurement).filter(
        DamageMeasurement.prediction_id.in_(pred_ids)
    ).all() if pred_ids else []
    severities = db.query(SeverityAssessment).filter(
        SeverityAssessment.prediction_id.in_(pred_ids)
    ).all() if pred_ids else []
    tasks = db.query(MaintenanceTask).filter(MaintenanceTask.inspection_id == inspection_id).all()

    pred_map = {p.prediction_id: p for p in predictions}
    meas_map = {m.prediction_id: m for m in measurements}
    sev_map = {s.prediction_id: s for s in severities}
    pred_by_img = {p.image_id: p for p in predictions}

    max_severity = max((s.severity_level for s in severities), default=0)

    return {
        "inspection": insp,
        "asset": asset,
        "inspector": inspector,
        "images": images,
        "predictions": predictions,
        "measurements": measurements,
        "severities": severities,
        "tasks": tasks,
        "pred_map": pred_map,
        "meas_map": meas_map,
        "sev_map": sev_map,
        "pred_by_img": pred_by_img,
        "max_severity": max_severity,
    }


def generate_json_report(inspection_id: int, db: Session) -> bytes:
    """Generate JSON format report."""
    data = _get_report_data(inspection_id, db)
    insp = data["inspection"]
    asset = data["asset"]

    report = {
        "report_metadata": {
            "generated_at": datetime.utcnow().isoformat() + "Z",
            "report_format": "JSON",
            "tool": "InfraScan AI Platform",
            "disclaimer": (
                "This report contains AI-generated analysis results. "
                "It cannot determine structural safety. "
                "Critical findings require qualified engineering review."
            ),
        },
        "inspection": {
            "inspection_id": insp.inspection_id,
            "status": insp.status,
            "inspection_date": insp.inspection_date.isoformat(),
            "created_at": insp.created_at.isoformat(),
        },
        "asset": {
            "asset_id": asset.asset_id if asset else None,
            "name": asset.name if asset else "N/A",
            "asset_type": asset.asset_type if asset else None,
            "material_type": asset.material_type if asset else None,
            "address": asset.address if asset else None,
            "latitude": asset.latitude if asset else None,
            "longitude": asset.longitude if asset else None,
            "importance_level": asset.importance_level if asset else None,
        } if asset else {},
        "inspector": {
            "full_name": data["inspector"].full_name if data["inspector"] else "N/A",
            "email": data["inspector"].email if data["inspector"] else "N/A",
        },
        "summary": {
            "total_images": len(data["images"]),
            "analyzed_images": len(data["predictions"]),
            "cracked_images": sum(1 for p in data["predictions"] if p.has_crack),
            "max_severity_level": data["max_severity"],
            "max_severity_label": {0: "No Visible Damage", 1: "Minor", 2: "Moderate", 3: "Severe", 4: "Critical"}.get(data["max_severity"], "Unknown"),
        },
        "images": [],
        "maintenance_tasks": [
            {
                "task_id": t.task_id,
                "title": t.title,
                "priority": t.priority,
                "status": t.status,
                "due_date": t.due_date.isoformat() if t.due_date else None,
            }
            for t in data["tasks"]
        ],
    }

    for img in data["images"]:
        pred = data["pred_by_img"].get(img.image_id)
        meas = data["meas_map"].get(pred.prediction_id) if pred else None
        sev = data["sev_map"].get(pred.prediction_id) if pred else None

        img_data = {
            "image_id": img.image_id,
            "filename": img.original_filename,
            "source": img.source,
            "quality_status": img.quality_status,
            "blur_score": img.blur_score,
            "brightness_score": img.brightness_score,
            "analysis": None,
        }
        if pred:
            img_data["analysis"] = {
                "has_crack": pred.has_crack,
                "confidence": pred.overall_confidence,
                "damage_categories": pred.damage_categories,
                "crack_coverage_ratio": pred.crack_coverage_ratio,
                "measurements": {
                    "length_px": meas.crack_length_px if meas else None,
                    "width_px": meas.crack_width_px if meas else None,
                    "area_px": meas.crack_area_px if meas else None,
                    "density": meas.crack_density if meas else None,
                } if meas else None,
                "severity": {
                    "level": sev.severity_level if sev else None,
                    "label": sev.severity_label if sev else None,
                    "priority": sev.maintenance_priority if sev else None,
                } if sev else None,
            }
        report["images"].append(img_data)

    return json.dumps(report, indent=2, default=str).encode("utf-8")


def generate_csv_report(inspection_id: int, db: Session) -> bytes:
    """Generate CSV format report (per-image rows)."""
    try:
        import csv
        import io as _io
        data = _get_report_data(inspection_id, db)

        output = _io.StringIO()
        writer = csv.writer(output)

        # Header
        writer.writerow([
            "image_id", "filename", "source", "quality_status", "blur_score", "brightness_score",
            "has_crack", "confidence", "damage_categories", "crack_coverage_ratio",
            "crack_length_px", "crack_width_px", "crack_area_px", "crack_density",
            "severity_level", "severity_label", "maintenance_priority",
        ])

        for img in data["images"]:
            pred = data["pred_by_img"].get(img.image_id)
            meas = data["meas_map"].get(pred.prediction_id) if pred else None
            sev = data["sev_map"].get(pred.prediction_id) if pred else None

            writer.writerow([
                img.image_id,
                img.original_filename,
                img.source,
                img.quality_status,
                round(img.blur_score, 2),
                round(img.brightness_score, 2),
                pred.has_crack if pred else "",
                round(pred.overall_confidence, 4) if pred else "",
                ";".join(pred.damage_categories or []) if pred else "",
                round(pred.crack_coverage_ratio, 6) if pred else "",
                round(meas.crack_length_px, 2) if meas else "",
                round(meas.crack_width_px, 2) if meas else "",
                meas.crack_area_px if meas else "",
                round(meas.crack_density, 6) if meas else "",
                sev.severity_level if sev else "",
                sev.severity_label if sev else "",
                sev.maintenance_priority if sev else "",
            ])

        return output.getvalue().encode("utf-8")
    except Exception as e:
        logger.error(f"CSV generation failed: {e}")
        raise


def generate_excel_report(inspection_id: int, db: Session) -> bytes:
    """Generate Excel format report using openpyxl."""
    try:
        import openpyxl
        from openpyxl.styles import Font, PatternFill, Alignment
        from openpyxl.utils import get_column_letter

        data = _get_report_data(inspection_id, db)
        insp = data["inspection"]
        asset = data["asset"]

        wb = openpyxl.Workbook()

        # --- Summary Sheet ---
        ws = wb.active
        ws.title = "Summary"
        header_fill = PatternFill("solid", fgColor="1E3A5F")
        header_font = Font(bold=True, color="FFFFFF", size=12)

        ws["A1"] = "InfraScan — Inspection Report"
        ws["A1"].font = Font(bold=True, size=16)
        ws.merge_cells("A1:D1")
        ws["A2"] = f"Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}"

        rows = [
            ("Inspection ID", insp.inspection_id),
            ("Asset Name", asset.name if asset else "N/A"),
            ("Asset Type", asset.asset_type if asset else "N/A"),
            ("Material", asset.material_type if asset else "N/A"),
            ("Location", asset.address if asset else "N/A"),
            ("Inspection Date", insp.inspection_date.isoformat()),
            ("Status", insp.status),
            ("Inspector", data["inspector"].full_name if data["inspector"] else "N/A"),
            ("Total Images", len(data["images"])),
            ("Analyzed Images", len(data["predictions"])),
            ("Cracked Images", sum(1 for p in data["predictions"] if p.has_crack)),
            ("Max Severity", f"{data['max_severity']} - " + {0: "No Damage", 1: "Minor", 2: "Moderate", 3: "Severe", 4: "Critical"}.get(data["max_severity"], "Unknown")),
        ]
        for i, (k, v) in enumerate(rows, start=4):
            ws[f"A{i}"] = k
            ws[f"A{i}"].font = Font(bold=True)
            ws[f"B{i}"] = str(v)

        # --- Images Sheet ---
        ws2 = wb.create_sheet("Image Analysis")
        headers = [
            "Image ID", "Filename", "Source", "Quality", "Blur Score", "Brightness",
            "Has Crack", "Confidence", "Damage Categories", "Coverage %",
            "Length (px)", "Width (px)", "Area (px)", "Severity Level", "Severity Label", "Priority"
        ]
        for col, h in enumerate(headers, 1):
            cell = ws2.cell(row=1, column=col, value=h)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal="center")

        for row_idx, img in enumerate(data["images"], start=2):
            pred = data["pred_by_img"].get(img.image_id)
            meas = data["meas_map"].get(pred.prediction_id) if pred else None
            sev = data["sev_map"].get(pred.prediction_id) if pred else None

            ws2.cell(row=row_idx, column=1, value=img.image_id)
            ws2.cell(row=row_idx, column=2, value=img.original_filename)
            ws2.cell(row=row_idx, column=3, value=img.source)
            ws2.cell(row=row_idx, column=4, value=img.quality_status)
            ws2.cell(row=row_idx, column=5, value=round(img.blur_score, 2))
            ws2.cell(row=row_idx, column=6, value=round(img.brightness_score, 2))
            ws2.cell(row=row_idx, column=7, value=str(pred.has_crack) if pred else "Not analyzed")
            ws2.cell(row=row_idx, column=8, value=round(pred.overall_confidence, 4) if pred else "")
            ws2.cell(row=row_idx, column=9, value=", ".join(pred.damage_categories or []) if pred else "")
            ws2.cell(row=row_idx, column=10, value=f"{pred.crack_coverage_ratio:.2%}" if pred else "")
            ws2.cell(row=row_idx, column=11, value=round(meas.crack_length_px, 2) if meas else "")
            ws2.cell(row=row_idx, column=12, value=round(meas.crack_width_px, 2) if meas else "")
            ws2.cell(row=row_idx, column=13, value=meas.crack_area_px if meas else "")
            ws2.cell(row=row_idx, column=14, value=sev.severity_level if sev else "")
            ws2.cell(row=row_idx, column=15, value=sev.severity_label if sev else "")
            ws2.cell(row=row_idx, column=16, value=sev.maintenance_priority if sev else "")

        # Auto-fit columns
        for ws_obj in [ws, ws2]:
            for col in ws_obj.columns:
                max_len = max((len(str(c.value or "")) for c in col), default=0)
                ws_obj.column_dimensions[get_column_letter(col[0].column)].width = min(max_len + 4, 50)

        buf = BytesIO()
        wb.save(buf)
        return buf.getvalue()
    except ImportError:
        raise ImportError("openpyxl is required for Excel export. Install it: pip install openpyxl")


def generate_pdf_report(inspection_id: int, db: Session) -> bytes:
    """Generate professional PDF report using ReportLab."""
    try:
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.lib.units import cm, mm
        from reportlab.lib import colors
        from reportlab.platypus import (
            SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
            HRFlowable, PageBreak,
        )
        from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT

        data = _get_report_data(inspection_id, db)
        insp = data["inspection"]
        asset = data["asset"]
        inspector_user = data["inspector"]

        buf = BytesIO()
        doc = SimpleDocTemplate(
            buf,
            pagesize=A4,
            rightMargin=2 * cm,
            leftMargin=2 * cm,
            topMargin=2.5 * cm,
            bottomMargin=2 * cm,
            title=f"InfraScan Inspection Report #{inspection_id}",
            author="InfraScan AI Platform",
        )

        styles = getSampleStyleSheet()
        # Custom styles
        title_style = ParagraphStyle("Title", parent=styles["Title"],
                                     fontSize=22, textColor=colors.HexColor("#1E3A5F"),
                                     spaceAfter=6, alignment=TA_CENTER)
        subtitle_style = ParagraphStyle("Subtitle", parent=styles["Normal"],
                                        fontSize=12, textColor=colors.HexColor("#2D7DD2"),
                                        alignment=TA_CENTER, spaceAfter=4)
        section_style = ParagraphStyle("Section", parent=styles["Heading2"],
                                       fontSize=13, textColor=colors.HexColor("#1E3A5F"),
                                       spaceBefore=14, spaceAfter=6,
                                       borderPad=4, backColor=colors.HexColor("#EEF4FB"))
        body_style = ParagraphStyle("Body", parent=styles["Normal"],
                                    fontSize=10, leading=14, spaceAfter=4)
        small_style = ParagraphStyle("Small", parent=styles["Normal"],
                                     fontSize=8, textColor=colors.gray, leading=12)
        warn_style = ParagraphStyle("Warn", parent=styles["Normal"],
                                    fontSize=9, textColor=colors.HexColor("#B03A2E"),
                                    leading=12, spaceAfter=6)

        NAVY = colors.HexColor("#1E3A5F")
        TEAL = colors.HexColor("#2D7DD2")
        LIGHT_BLUE = colors.HexColor("#EEF4FB")
        SEVERITY_COLORS = {
            0: colors.HexColor("#27AE60"),
            1: colors.HexColor("#F0B429"),
            2: colors.HexColor("#F39C12"),
            3: colors.HexColor("#E74C3C"),
            4: colors.HexColor("#8E0000"),
        }
        sev_level = data["max_severity"]

        story = []

        # --- Cover Page ---
        story.append(Spacer(1, 2 * cm))
        story.append(Paragraph("InfraScan", title_style))
        story.append(Paragraph("AI-Powered Crack &amp; Damage Assessment for Civil Infrastructure", subtitle_style))
        story.append(HRFlowable(width="100%", thickness=2, color=TEAL, spaceAfter=20))
        story.append(Paragraph("Inspection Report", ParagraphStyle("H", parent=styles["Normal"],
                                                                    fontSize=16, alignment=TA_CENTER,
                                                                    textColor=NAVY, spaceBefore=10)))
        # Cover info table
        cover_data = [
            ["Inspection ID:", f"#{insp.inspection_id}"],
            ["Asset:", asset.name if asset else "N/A"],
            ["Asset Type:", asset.asset_type.replace("_", " ").title() if asset else "N/A"],
            ["Inspection Date:", insp.inspection_date.strftime("%d %B %Y")],
            ["Status:", insp.status.upper()],
            ["Inspector:", inspector_user.full_name if inspector_user else "N/A"],
            ["Overall Severity:", {0: "No Visible Damage", 1: "Minor Damage", 2: "Moderate Damage",
                                   3: "Severe Damage", 4: "Critical — Engineering Review Required"}.get(sev_level, "N/A")],
        ]
        cover_table = Table(cover_data, colWidths=[5 * cm, 10 * cm])
        cover_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (0, -1), LIGHT_BLUE),
            ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 11),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CCDDEE")),
            ("ROWBACKGROUNDS", (1, 0), (-1, -1), [colors.white, colors.HexColor("#F7FAFF")]),
            ("PADDING", (0, 0), (-1, -1), 8),
            ("TEXTCOLOR", (1, -1), (1, -1), SEVERITY_COLORS.get(sev_level, NAVY)),
            ("FONTNAME", (1, -1), (1, -1), "Helvetica-Bold"),
        ]))
        story.append(Spacer(1, 1 * cm))
        story.append(cover_table)
        story.append(Spacer(1, 0.5 * cm))

        story.append(Paragraph(
            f"Generated: {datetime.utcnow().strftime('%d %B %Y, %H:%M UTC')}",
            small_style,
        ))
        story.append(PageBreak())

        # --- Disclaimer ---
        story.append(Paragraph("⚠ IMPORTANT DISCLAIMER", section_style))
        story.append(Paragraph(
            "This report contains AI-generated crack detection and damage assessment results based on "
            "image analysis only. The findings are estimates and cannot determine actual structural safety "
            "or the need for immediate intervention. All critical or severe findings must be reviewed by a "
            "qualified civil or structural engineer before any engineering decisions are made. "
            "Pixel-based measurements are relative to image resolution and are not real-world dimensions "
            "unless a calibration scale was provided.",
            warn_style,
        ))

        # --- Asset Information ---
        if asset:
            story.append(Paragraph("Asset Information", section_style))
            asset_data = [
                ["Field", "Value"],
                ["Asset Name", asset.name],
                ["Type", asset.asset_type.replace("_", " ").title()],
                ["Material", asset.material_type.title()],
                ["Address", asset.address or "Not recorded"],
                ["Coordinates", f"Lat: {asset.latitude}, Lon: {asset.longitude}"],
                ["Construction Year", str(asset.construction_year)],
                ["Importance Level", asset.importance_level.title()],
                ["Responsible Department", asset.responsible_department],
            ]
            asset_table = Table(asset_data, colWidths=[5 * cm, 10 * cm])
            asset_table.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), NAVY),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 10),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CCDDEE")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F7FAFF")]),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]))
            story.append(asset_table)

        # --- Inspection Summary ---
        story.append(Paragraph("Inspection Summary", section_style))
        total_analyzed = len(data["predictions"])
        cracked_count = sum(1 for p in data["predictions"] if p.has_crack)
        summary_data = [
            ["Metric", "Value"],
            ["Total Images Uploaded", str(len(data["images"]))],
            ["Images Analyzed by AI", str(total_analyzed)],
            ["Images with Cracks Detected", str(cracked_count)],
            ["Maximum Severity Level", f"{sev_level} — " + {0: "No Damage", 1: "Minor", 2: "Moderate", 3: "Severe", 4: "Critical"}.get(sev_level, "N/A")],
            ["Maintenance Tasks Created", str(len(data["tasks"]))],
        ]
        sum_table = Table(summary_data, colWidths=[8 * cm, 7 * cm])
        sum_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), TEAL),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 10),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CCDDEE")),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F7FAFF")]),
            ("PADDING", (0, 0), (-1, -1), 6),
        ]))
        story.append(sum_table)

        # --- Per-Image Analysis Results ---
        story.append(Paragraph("Image-Level Analysis Results", section_style))
        img_header = ["ID", "Filename", "Quality", "Crack?", "Conf.", "Coverage", "Severity"]
        img_rows = [img_header]
        for img in data["images"][:20]:  # Limit to 20 images in PDF
            pred = data["pred_by_img"].get(img.image_id)
            sev = data["sev_map"].get(pred.prediction_id) if pred else None
            img_rows.append([
                str(img.image_id),
                img.original_filename[:25],
                img.quality_status,
                "Yes" if (pred and pred.has_crack) else ("No" if pred else "N/A"),
                f"{pred.overall_confidence:.0%}" if pred else "N/A",
                f"{pred.crack_coverage_ratio:.1%}" if pred else "N/A",
                f"{sev.severity_level} — {sev.severity_label[:12]}" if sev else "N/A",
            ])

        col_widths = [1.2 * cm, 4.5 * cm, 1.8 * cm, 1.5 * cm, 1.5 * cm, 1.8 * cm, 4.0 * cm]
        img_table = Table(img_rows, colWidths=col_widths, repeatRows=1)
        img_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), NAVY),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("GRID", (0, 0), (-1, -1), 0.3, colors.HexColor("#CCDDEE")),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F7FAFF")]),
            ("PADDING", (0, 0), (-1, -1), 4),
            ("ALIGN", (0, 0), (-1, -1), "CENTER"),
            ("ALIGN", (1, 1), (1, -1), "LEFT"),
        ]))
        story.append(img_table)

        # --- Maintenance Tasks ---
        if data["tasks"]:
            story.append(Paragraph("Maintenance Recommendations", section_style))
            task_header = ["#", "Title", "Priority", "Status", "Due Date"]
            task_rows = [task_header]
            for t in data["tasks"]:
                task_rows.append([
                    str(t.task_id),
                    t.title[:40],
                    t.priority.replace("_", " ").title(),
                    t.status,
                    t.due_date.isoformat() if t.due_date else "N/A",
                ])
            task_table = Table(task_rows, colWidths=[1.5 * cm, 7 * cm, 3.5 * cm, 2.5 * cm, 2.5 * cm])
            task_table.setStyle(TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), TEAL),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 9),
                ("GRID", (0, 0), (-1, -1), 0.3, colors.HexColor("#CCDDEE")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F7FAFF")]),
                ("PADDING", (0, 0), (-1, -1), 5),
            ]))
            story.append(task_table)

        # --- Limitations ---
        story.append(Paragraph("Limitations and Notes", section_style))
        story.append(Paragraph(
            "1. All measurements are pixel-based unless a calibration scale (px/mm) was provided.\n"
            "2. The AI model (YOLOv8) was trained on the SDNET2018 dataset (concrete structures).\n"
            "3. Heuristic damage classification (corrosion, spalling) uses color analysis and may have higher uncertainty.\n"
            "4. This report does not constitute a structural safety assessment.\n"
            "5. Images with quality_status='rejected' were excluded from AI analysis.",
            body_style,
        ))

        doc.build(story, onFirstPage=_add_page_number, onLaterPages=_add_page_number)
        return buf.getvalue()

    except ImportError:
        raise ImportError("reportlab is required for PDF export. Install it: pip install reportlab")


def _add_page_number(canvas, doc):
    """Add page numbers to PDF."""
    from reportlab.lib.units import cm
    canvas.saveState()
    canvas.setFont("Helvetica", 8)
    canvas.setFillColorRGB(0.5, 0.5, 0.5)
    canvas.drawString(2 * cm, 1.2 * cm, f"InfraScan AI Platform — Page {doc.page}")
    canvas.drawRightString(19 * cm, 1.2 * cm, "CONFIDENTIAL — FOR ENGINEERING USE ONLY")
    canvas.restoreState()
