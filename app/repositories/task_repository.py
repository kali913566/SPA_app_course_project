from sqlalchemy import case, func, or_, select, text
from sqlalchemy.orm import Session, aliased

from app.models.client import Client
from app.models.project import Project
from app.models.task import Task
from app.models.user import User


class TaskRepository:
    def __init__(self, db: Session):
        self.db = db

    def _base_select(self):
        return (
            select(
                Task,
                Project.title.label("project_title"),
                Client.name.label("client_name"),
                Client.id.label("client_id"),
                User.full_name.label("assignee_name"),
            )
            .join(Project, Project.id == Task.project_id)
            .join(Client, Client.id == Project.client_id)
            .outerjoin(User, User.id == Task.assignee_id)
        )

    def list_tasks(self, *, q, status, priority, project_id, assignee_id, mine, overdue, user_id, page, limit):
        stmt = self._base_select()
        if q.strip():
            pattern = f"%{q.strip().lower()}%"
            stmt = stmt.where(
                or_(
                    func.py_lower(Task.title).like(pattern),
                    func.py_lower(Task.description).like(pattern),
                    func.py_lower(Project.title).like(pattern),
                    func.py_lower(User.full_name).like(pattern),
                )
            )
        if status:
            stmt = stmt.where(Task.status == status)
        if priority:
            stmt = stmt.where(Task.priority == priority)
        if project_id:
            stmt = stmt.where(Task.project_id == project_id)
        if assignee_id:
            stmt = stmt.where(Task.assignee_id == assignee_id)
        if mine:
            stmt = stmt.where(Task.assignee_id == user_id)
        if overdue:
            stmt = stmt.where(
                Task.status != "done",
                Task.due_date.is_not(None),
                Task.due_date < func.date("now"),
            )

        total = self.db.execute(
            select(func.count()).select_from(stmt.with_only_columns(Task.id).subquery())
        ).scalar_one()

        rows = self.db.execute(
            stmt.order_by(
                case((Task.status == "done", 1), else_=0),
                case((Task.due_date.is_(None), 1), else_=0),
                Task.due_date.asc(),
                Task.id.desc(),
            )
            .limit(limit)
            .offset((page - 1) * limit)
        ).all()
        return rows, total

    def get(self, task_id: int):
        return self.db.execute(self._base_select().where(Task.id == task_id)).first()

    def get_entity(self, task_id: int) -> Task | None:
        return self.db.get(Task, task_id)

    def create(self, **data) -> Task:
        task = Task(**data)
        self.db.add(task)
        self.db.flush()
        return task

    def delete(self, task: Task) -> None:
        self.db.delete(task)

    def project_exists(self, project_id: int) -> bool:
        return self.db.get(Project, project_id) is not None

    def active_user_exists(self, user_id: int) -> bool:
        user = self.db.get(User, user_id)
        return bool(user and user.is_active)
