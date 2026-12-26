from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, aliased

from app.models.client import Client
from app.models.project import Project
from app.models.task import Task
from app.models.user import User


class ProjectRepository:
    def __init__(self, db: Session):
        self.db = db

    def _base_select(self):
        tasks_total = (
            select(func.count(Task.id))
            .where(Task.project_id == Project.id)
            .correlate(Project)
            .scalar_subquery()
            .label("tasks_total")
        )
        tasks_done = (
            select(func.count(Task.id))
            .where(Task.project_id == Project.id, Task.status == "done")
            .correlate(Project)
            .scalar_subquery()
            .label("tasks_done")
        )
        Manager = aliased(User)
        return (
            select(
                Project,
                Client.name.label("client_name"),
                Client.company.label("client_company"),
                Manager.full_name.label("manager_name"),
                tasks_total,
                tasks_done,
            )
            .join(Client, Client.id == Project.client_id)
            .outerjoin(Manager, Manager.id == Project.manager_id)
        )

    def list_projects(self, q, status, priority, client_id, page, limit):
        stmt = self._base_select()
        if q.strip():
            pattern = f"%{q.strip().lower()}%"
            stmt = stmt.where(
                or_(
                    func.py_lower(Project.title).like(pattern),
                    func.py_lower(Client.name).like(pattern),
                    func.py_lower(Client.company).like(pattern),
                    func.py_lower(Project.description).like(pattern),
                )
            )
        if status:
            stmt = stmt.where(Project.status == status)
        if priority:
            stmt = stmt.where(Project.priority == priority)
        if client_id:
            stmt = stmt.where(Project.client_id == client_id)

        total = self.db.execute(
            select(func.count()).select_from(stmt.with_only_columns(Project.id).subquery())
        ).scalar_one()
        rows = self.db.execute(
            stmt.order_by(Project.created_at.desc(), Project.id.desc())
            .limit(limit)
            .offset((page - 1) * limit)
        ).all()
        return rows, total

    def get(self, project_id: int):
        return self.db.execute(self._base_select().where(Project.id == project_id)).first()

    def get_entity(self, project_id: int) -> Project | None:
        return self.db.get(Project, project_id)

    def create(self, **data) -> Project:
        project = Project(**data)
        self.db.add(project)
        self.db.flush()
        return project

    def delete(self, project: Project) -> None:
        self.db.delete(project)

    def client_exists(self, client_id: int) -> bool:
        return self.db.get(Client, client_id) is not None

    def active_user_exists(self, user_id: int) -> bool:
        user = self.db.get(User, user_id)
        return bool(user and user.is_active)

    def count_by_client(self, client_id: int) -> int:
        return self.db.execute(
            select(func.count(Project.id)).where(Project.client_id == client_id)
        ).scalar_one()
