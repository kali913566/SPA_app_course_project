from fastapi import HTTPException
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.constants import TASK_STATUS_LABELS
from app.repositories.activity_repository import ActivityRepository
from app.repositories.task_repository import TaskRepository
from app.viewmodels.common import paginate
from app.viewmodels.tasks import TaskIn, TaskStatusIn


def _vm(row):
    task, project_title, client_name, client_id, assignee_name = row
    return {
        "id": task.id,
        "title": task.title,
        "description": task.description,
        "project_id": task.project_id,
        "project_title": project_title,
        "client_id": client_id,
        "client_name": client_name,
        "assignee_id": task.assignee_id,
        "assignee_name": assignee_name,
        "status": task.status,
        "priority": task.priority,
        "due_date": task.due_date,
        "created_by": task.created_by,
        "created_at": task.created_at,
        "updated_at": task.updated_at,
    }


def can_edit_task(user: dict, task_entity) -> bool:
    if user["role"] in ("admin", "manager"):
        return True
    return user["id"] in (task_entity.assignee_id, task_entity.created_by)


class TaskService:
    def __init__(self, db: Session):
        self.db = db
        self.repo = TaskRepository(db)
        self.activity = ActivityRepository(db)

    def _validate(self, payload: TaskIn):
        if not self.repo.project_exists(payload.project_id):
            raise HTTPException(400, "Выбранный проект не найден")
        if payload.assignee_id is not None and not self.repo.active_user_exists(payload.assignee_id):
            raise HTTPException(400, "Выбранный исполнитель не найден")

    def _ensure_can_edit(self, user, task_entity):
        if not can_edit_task(user, task_entity):
            raise HTTPException(403, "Вы можете изменять только свои задачи")

    def list(self, **kwargs):
        rows, total = self.repo.list_tasks(**kwargs)
        return paginate([_vm(r) for r in rows], total, kwargs['page'], kwargs['limit'])

    def get(self, task_id: int):
        row = self.repo.get(task_id)
        if row is None:
            raise HTTPException(404, "Задача не найдена")
        return _vm(row)

    def create(self, payload: TaskIn, user: dict):
        self._validate(payload)
        task = self.repo.create(
            title=payload.title,
            description=payload.description,
            project_id=payload.project_id,
            assignee_id=payload.assignee_id,
            status=payload.status,
            priority=payload.priority,
            due_date=payload.due_date.isoformat() if payload.due_date else None,
            created_by=user["id"],
        )
        self.activity.log(user["id"], "create", "task", task.id, f"Создана задача «{payload.title}»")
        self.db.commit()
        return self.get(task.id)

    def update(self, task_id: int, payload: TaskIn, user: dict):
        row = self.repo.get(task_id)
        if row is None:
            raise HTTPException(404, "Задача не найдена")
        task_entity = row[0]
        self._ensure_can_edit(user, task_entity)
        self._validate(payload)
        task_entity.title = payload.title
        task_entity.description = payload.description
        task_entity.project_id = payload.project_id
        task_entity.assignee_id = payload.assignee_id
        task_entity.status = payload.status
        task_entity.priority = payload.priority
        task_entity.due_date = payload.due_date.isoformat() if payload.due_date else None
        self.db.execute(text("UPDATE tasks SET updated_at = datetime('now') WHERE id = :id"), {"id": task_id})
        self.activity.log(user["id"], "update", "task", task_id, f"Обновлена задача «{payload.title}»")
        self.db.commit()
        return self.get(task_id)

    def update_status(self, task_id: int, payload: TaskStatusIn, user: dict):
        row = self.repo.get(task_id)
        if row is None:
            raise HTTPException(404, "Задача не найдена")
        task_entity = row[0]
        self._ensure_can_edit(user, task_entity)
        task_entity.status = payload.status
        self.db.execute(text("UPDATE tasks SET updated_at = datetime('now') WHERE id = :id"), {"id": task_id})
        self.activity.log(
            user["id"], "update", "task", task_id,
            f"Задача «{task_entity.title}» переведена в статус «{TASK_STATUS_LABELS[payload.status]}»",
        )
        self.db.commit()
        return self.get(task_id)

    def delete(self, task_id: int, user: dict):
        row = self.repo.get(task_id)
        if row is None:
            raise HTTPException(404, "Задача не найдена")
        task_entity = row[0]
        self._ensure_can_edit(user, task_entity)
        self.repo.delete(task_entity)
        self.activity.log(user["id"], "delete", "task", task_id, f"Удалена задача «{task_entity.title}»")
        self.db.commit()
        return {"message": "Задача удалена"}
