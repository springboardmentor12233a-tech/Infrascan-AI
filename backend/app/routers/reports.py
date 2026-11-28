"""
Report Generation Router
"""
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from fastapi.responses import Response, StreamingResponse
from sqlalchemy.orm import Session
import io

from app.database import get_db
from app.deps import get_current_user
from app.models.user import User
from app.models.report_record import ReportRecord
from app.models.inspection import Inspection
from app.services.notification_service import notify_report_generated

router = APIRouter(prefix="/reports", tags=["Reports"])


@router.post("/inspections/{inspection_id}/generate")
def generate_report(
    inspection_id: int,
    report_format: str = Query("pdf", description="Format: pdf, csv, excel, json"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Generate and immediately return an inspection report in the requested format.
    Synchronous generation — suitable for small to medium inspections.
    """
    allowed_formats = ["pdf", "csv", "excel", "json"]
    if report_format not in allowed_formats:
        raise HTTPException(400, detail=f"Invalid format. Allowed: {', '.join(allowed_formats)}")

    insp = db.query(Inspection).filter(Inspection.inspection_id == inspection_id).first()
    if not insp:
        raise HTTPException(404, detail="Inspection not found")

    # Create report record
    record = ReportRecord(
        inspection_id=inspection_id,
        generated_by=current_user.user_id,
        report_format=report_format,
        status="generating",
    )
    db.add(record)
    db.commit()

    try:
        from app.services.report_service import (
            generate_pdf_report,
            generate_csv_report,
            generate_excel_report,
            generate_json_report,
        )

        if report_format == "pdf":
            content = generate_pdf_report(inspection_id, db)
            media_type = "application/pdf"
            filename = f"InfraScan_Inspection_{inspection_id}.pdf"
        elif report_format == "csv":
            content = generate_csv_report(inspection_id, db)
            media_type = "text/csv"
            filename = f"InfraScan_Inspection_{inspection_id}.csv"
        elif report_format == "excel":
            content = generate_excel_report(inspection_id, db)
            media_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            filename = f"InfraScan_Inspection_{inspection_id}.xlsx"
        else:  # json
            content = generate_json_report(inspection_id, db)
            media_type = "application/json"
            filename = f"InfraScan_Inspection_{inspection_id}.json"

        # Update record status
        record.status = "completed"
        record.file_size_bytes = len(content)
        from datetime import datetime
        record.completed_at = datetime.utcnow()
        db.commit()

        # Create notification
        notify_report_generated(db, current_user.user_id, inspection_id, report_format)

        return Response(
            content=content,
            media_type=media_type,
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )

    except ImportError as e:
        record.status = "failed"
        record.error_message = str(e)
        db.commit()
        raise HTTPException(500, detail=f"Required library not installed: {e}")
    except Exception as e:
        record.status = "failed"
        record.error_message = str(e)
        db.commit()
        raise HTTPException(500, detail=f"Report generation failed: {e}")


@router.get("/inspections/{inspection_id}/history")
def get_report_history(
    inspection_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get list of previously generated reports for an inspection."""
    records = (
        db.query(ReportRecord)
        .filter(ReportRecord.inspection_id == inspection_id)
        .order_by(ReportRecord.created_at.desc())
        .all()
    )
    return [
        {
            "report_id": r.report_id,
            "report_format": r.report_format,
            "status": r.status,
            "file_size_bytes": r.file_size_bytes,
            "created_at": r.created_at.isoformat(),
            "completed_at": r.completed_at.isoformat() if r.completed_at else None,
        }
        for r in records
    ]
