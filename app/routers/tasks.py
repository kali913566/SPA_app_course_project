"""CRUD задач и быстрое изменение статуса."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.services.task_service import TaskService
from app.viewmodels.tasks import TaskIn, TaskStatusIn

router = APIRouter(prefix="/api/tasks", tags=["Задачи"])


@router.get("")
def list_tasks(
    q: str = "",
    status: str = "",
    priority: str = "",
    project_id: int | None = Query(None, gt=0),
    assignee_id: int | None = Query(None, gt=0),
    mine: bool = False,
    overdue: bool = False,
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    return TaskService(db).list(
        q=q, status=status, priority=priority, project_id=project_id,
        assignee_id=assignee_id, mine=mine, overdue=overdue,
        user_id=user["id"], page=page, limit=limit,
    )


@router.get("/{task_id}")
def get_task(task_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    return TaskService(db).get(task_id)


@router.post("", status_code=201)
def create_task(payload: TaskIn, db: Session = Depends(get_db), user=Depends(get_current_user)):
    return TaskService(db).create(payload, user)


@router.put("/{task_id}")
def update_task(task_id: int, payload: TaskIn, db: Session = Depends(get_db), user=Depends(get_current_user)):
    return TaskService(db).update(task_id, payload, user)


@router.patch("/{task_id}/status")
def update_task_status(task_id: int, payload: TaskStatusIn, db: Session = Depends(get_db), user=Depends(get_current_user)):
    return TaskService(db).update_status(task_id, payload, user)


@router.delete("/{task_id}")
def delete_task(task_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    return TaskService(db).delete(task_id, user)
