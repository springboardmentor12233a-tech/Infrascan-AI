"""
Maintenance Tasks Router
"""
from datetime import date
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, require_roles
from app.models.user import User
from app.models.maintenance_task import MaintenanceTask, TASK_PRIORITIES, TASK_STATUSES
from app.models.inspection import Inspection
from app.models.asset import InfrastructureAsset
from app.services.notification_service import create_notification

router = APIRouter(prefix="/maintenance", tags=["Maintenance"])


class TaskCreate(BaseModel):
    inspection_id: int
    asset_id: int
    prediction_id: Optional[int] = None
    title: str
    description: Optional[str] = None
    priority: str = "routine_monitoring"
    assigned_to: Optional[int] = None
    due_date: Optional[date] = None
    follow_up_inspection_date: Optional[date] = None


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    priority: Optional[str] = None
    status: Optional[str] = None
    assigned_to: Optional[int] = None
    due_date: Optional[date] = None
    follow_up_inspection_date: Optional[date] = None


def _task_to_dict(task: MaintenanceTask) -> dict:
    return {
        "task_id": task.task_id,
        "inspection_id": task.inspection_id,
        "asset_id": task.asset_id,
        "prediction_id": task.prediction_id,
        "title": task.title,
        "description": task.description,
        "priority": task.priority,
        "status": task.status,
        "assigned_to": task.assigned_to,
        "created_by": task.created_by,
        "due_date": task.due_date.isoformat() if task.due_date else None,
        "follow_up_inspection_date": task.follow_up_inspection_date.isoformat() if task.follow_up_inspection_date else None,
        "completed_at": task.completed_at.isoformat() if task.completed_at else None,
        "created_at": task.created_at.isoformat(),
    }


@router.post("", status_code=201)
def create_task(
    body: TaskCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("civil_engineer", "manager", "admin")),
):
    if body.priority not in TASK_PRIORITIES:
        raise HTTPException(400, detail=f"Invalid priority. Allowed: {TASK_PRIORITIES}")

    task = MaintenanceTask(
        inspection_id=body.inspection_id,
        asset_id=body.asset_id,
        prediction_id=body.prediction_id,
        title=body.title,
        description=body.description,
        priority=body.priority,
        assigned_to=body.assigned_to,
        created_by=current_user.user_id,
        due_date=body.due_date,
        follow_up_inspection_date=body.follow_up_inspection_date,
    )
    db.add(task)
    db.commit()
    db.refresh(task)

    # Notify assignee
    if body.assigned_to:
        create_notification(
            db=db,
            user_id=body.assigned_to,
            notification_type="maintenance_task_assigned",
            level="medium",
            title="Maintenance Task Assigned",
            message=f"You have been assigned a maintenance task: {body.title}",
            entity_type="inspection",
            entity_id=body.inspection_id,
            link_url=f"/inspections/{body.inspection_id}",
        )

    return _task_to_dict(task)


@router.get("")
def list_tasks(
    asset_id: Optional[int] = None,
    inspection_id: Optional[int] = None,
    priority: Optional[str] = None,
    task_status: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    q = db.query(MaintenanceTask)
    if asset_id:
        q = q.filter(MaintenanceTask.asset_id == asset_id)
    if inspection_id:
        q = q.filter(MaintenanceTask.inspection_id == inspection_id)
    if priority:
        q = q.filter(MaintenanceTask.priority == priority)
    if task_status:
        q = q.filter(MaintenanceTask.status == task_status)

    # Maintenance engineers see only their assigned tasks
    if current_user.role == "maintenance_engineer":
        q = q.filter(MaintenanceTask.assigned_to == current_user.user_id)

    tasks = q.order_by(MaintenanceTask.created_at.desc()).offset(skip).limit(limit).all()
    return [_task_to_dict(t) for t in tasks]


@router.get("/{task_id}")
def get_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = db.query(MaintenanceTask).filter(MaintenanceTask.task_id == task_id).first()
    if not task:
        raise HTTPException(404, detail="Task not found")
    return _task_to_dict(task)


@router.put("/{task_id}")
def update_task(
    task_id: int,
    body: TaskUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    task = db.query(MaintenanceTask).filter(MaintenanceTask.task_id == task_id).first()
    if not task:
        raise HTTPException(404, detail="Task not found")

    # Only creator, admin, manager, or civil_engineer can update
    if current_user.role not in ("admin", "manager", "civil_engineer") and task.created_by != current_user.user_id:
        raise HTTPException(403, detail="Access denied")

    if body.title is not None:
        task.title = body.title
    if body.description is not None:
        task.description = body.description
    if body.priority is not None:
        if body.priority not in TASK_PRIORITIES:
            raise HTTPException(400, detail=f"Invalid priority")
        task.priority = body.priority
    if body.status is not None:
        if body.status not in TASK_STATUSES:
            raise HTTPException(400, detail=f"Invalid status")
        task.status = body.status
        if body.status == "completed":
            from datetime import datetime
            task.completed_at = datetime.utcnow()
    if body.assigned_to is not None:
        task.assigned_to = body.assigned_to
    if body.due_date is not None:
        task.due_date = body.due_date
    if body.follow_up_inspection_date is not None:
        task.follow_up_inspection_date = body.follow_up_inspection_date

    db.commit()
    db.refresh(task)
    return _task_to_dict(task)


@router.delete("/{task_id}", status_code=204)
def delete_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin", "manager")),
):
    task = db.query(MaintenanceTask).filter(MaintenanceTask.task_id == task_id).first()
    if not task:
        raise HTTPException(404, detail="Task not found")
    db.delete(task)
    db.commit()
