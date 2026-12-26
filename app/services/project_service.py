from fastapi import HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.repositories.activity_repository import ActivityRepository
from app.repositories.project_repository import ProjectRepository
from app.viewmodels.common import paginate
from app.viewmodels.projects import ProjectIn


def _vm(row):
    project, client_name, client_company, manager_name, tasks_total, tasks_done = row
    return {
        "id": project.id,
        "title": project.title,
        "description": project.description,
        "client_id": project.client_id,
        "client_name": client_name,
        "client_company": client_company,
        "manager_id": project.manager_id,
        "manager_name": manager_name,
        "status": project.status,
        "priority": project.priority,
        "budget": float(project.budget),
        "start_date": project.start_date,
        "deadline": project.deadline,
        "created_by": project.created_by,
        "created_at": project.created_at,
        "updated_at": project.updated_at,
        "tasks_total": tasks_total or 0,
        "tasks_done": tasks_done or 0,
    }


class ProjectService:
    def __init__(self, db: Session):
        self.db = db
        self.repo = ProjectRepository(db)
        self.activity = ActivityRepository(db)

    def _validate(self, payload: ProjectIn):
        if not self.repo.client_exists(payload.client_id):
            raise HTTPException(400, "Выбранный клиент не найден")
        if payload.manager_id is not None and not self.repo.active_user_exists(payload.manager_id):
            raise HTTPException(400, "Выбранный менеджер не найден")

    def list(self, q, status, priority, client_id, page, limit):
        rows, total = self.repo.list_projects(q, status, priority, client_id, page, limit)
        return paginate([_vm(r) for r in rows], total, page, limit)

    def get(self, project_id: int):
        row = self.repo.get(project_id)
        if row is None:
            raise HTTPException(404, "Проект не найден")
        return _vm(row)

    def create(self, payload: ProjectIn, user: dict):
        self._validate(payload)
        project = self.repo.create(
            title=payload.title,
            description=payload.description,
            client_id=payload.client_id,
            manager_id=payload.manager_id,
            status=payload.status,
            priority=payload.priority,
            budget=payload.budget,
            start_date=payload.start_date.isoformat() if payload.start_date else None,
            deadline=payload.deadline.isoformat() if payload.deadline else None,
            created_by=user["id"],
        )
        self.activity.log(user["id"], "create", "project", project.id, f"Создан проект «{payload.title}»")
        self.db.commit()
        return self.get(project.id)

    def update(self, project_id: int, payload: ProjectIn, user: dict):
        if self.repo.get(project_id) is None:
            raise HTTPException(404, "Проект не найден")
        self._validate(payload)
        project = self.repo.get_entity(project_id)
        project.title = payload.title
        project.description = payload.description
        project.client_id = payload.client_id
        project.manager_id = payload.manager_id
        project.status = payload.status
        project.priority = payload.priority
        project.budget = payload.budget
        project.start_date = payload.start_date.isoformat() if payload.start_date else None
        project.deadline = payload.deadline.isoformat() if payload.deadline else None
        self.db.execute(text("UPDATE projects SET updated_at = datetime('now') WHERE id = :id"), {"id": project_id})
        self.activity.log(user["id"], "update", "project", project_id, f"Обновлён проект «{payload.title}»")
        self.db.commit()
        return self.get(project_id)

    def delete(self, project_id: int, user: dict):
        row = self.repo.get(project_id)
        if row is None:
            raise HTTPException(404, "Проект не найден")
        project = row[0]
        self.repo.delete(project)
        self.activity.log(user["id"], "delete", "project", project_id, f"Удалён проект «{project.title}» вместе со всеми задачами")
        self.db.commit()
        return {"message": "Проект удалён"}
