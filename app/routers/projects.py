"""CRUD проектов компании."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_manager
from app.services.project_service import ProjectService
from app.viewmodels.projects import ProjectIn

router = APIRouter(prefix="/api/projects", tags=["Проекты"])


@router.get("")
def list_projects(
    q: str = "",
    status: str = "",
    priority: str = "",
    client_id: int | None = Query(None, gt=0),
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    return ProjectService(db).list(q, status, priority, client_id, page, limit)


@router.get("/{project_id}")
def get_project(project_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    return ProjectService(db).get(project_id)


@router.post("", status_code=201)
def create_project(payload: ProjectIn, db: Session = Depends(get_db), user=Depends(require_manager)):
    return ProjectService(db).create(payload, user)


@router.put("/{project_id}")
def update_project(project_id: int, payload: ProjectIn, db: Session = Depends(get_db), user=Depends(require_manager)):
    return ProjectService(db).update(project_id, payload, user)


@router.delete("/{project_id}")
def delete_project(project_id: int, db: Session = Depends(get_db), user=Depends(require_manager)):
    return ProjectService(db).delete(project_id, user)
