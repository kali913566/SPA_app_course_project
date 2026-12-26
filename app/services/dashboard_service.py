from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.models.client import Client
from app.models.project import Project
from app.models.task import Task
from app.models.user import User
from app.repositories.activity_repository import ActivityRepository

PROJECT_STATUSES = ["new", "in_progress", "on_hold", "done", "cancelled"]
TASK_STATUSES = ["todo", "in_progress", "review", "done"]


class DashboardService:
    def __init__(self, db: Session):
        self.db = db
        self.activity = ActivityRepository(db)

    def _count_by_status(self, model, statuses):
        rows = self.db.execute(select(model.status, func.count()).group_by(model.status)).all()
        counts = {r[0]: r[1] for r in rows}
        return [{"status": s, "count": counts.get(s, 0)} for s in statuses]

    def stats(self, user: dict):
        kpis = {
            "clients": self.db.execute(select(func.count()).select_from(Client).where(Client.status == 'active')).scalar_one(),
            "active_projects": self.db.execute(select(func.count()).select_from(Project).where(Project.status.in_(['new','in_progress','on_hold']))).scalar_one(),
            "open_tasks": self.db.execute(select(func.count()).select_from(Task).where(Task.status != 'done')).scalar_one(),
            "overdue_tasks": self.db.execute(select(func.count()).select_from(Task).where(Task.status != 'done', Task.due_date.is_not(None), Task.due_date < func.date('now'))).scalar_one(),
            "active_budget": float(self.db.execute(select(func.coalesce(func.sum(Project.budget), 0)).where(Project.status.in_(['new','in_progress','on_hold']))).scalar_one() or 0),
        }

        upcoming_rows = self.db.execute(
            select(
                Task.id, Task.title, Task.due_date, Task.priority, Task.status, Task.project_id,
                Project.title.label('project_title'), User.full_name.label('assignee_name')
            ).join(Project, Project.id == Task.project_id)
             .outerjoin(User, User.id == Task.assignee_id)
             .where(Task.status != 'done', Task.due_date.is_not(None), Task.due_date <= func.date('now', '+21 days'))
             .order_by(Task.due_date.asc()).limit(6)
        ).mappings().all()

        my_rows = self.db.execute(
            select(
                Task.id, Task.title, Task.due_date, Task.priority, Task.status,
                Project.title.label('project_title')
            ).join(Project, Project.id == Task.project_id)
             .where(Task.assignee_id == user['id'], Task.status != 'done')
             .order_by(
                 case_stmt(Task.due_date),
                 Task.due_date.asc()
             ).limit(5)
        )
        # simpler my_tasks with raw-ish ordering
        my_rows = self.db.execute(text('''
            SELECT t.id, t.title, t.due_date, t.priority, t.status, p.title AS project_title
            FROM tasks t JOIN projects p ON p.id = t.project_id
            WHERE t.assignee_id = :uid AND t.status != 'done'
            ORDER BY CASE WHEN t.due_date IS NULL THEN 1 ELSE 0 END, t.due_date ASC
            LIMIT 5
        '''), {"uid": user['id']}).mappings().all()

        act_rows = self.activity.recent(8)
        activity = [{
            "id": a.id, "action": a.action, "entity_type": a.entity_type,
            "entity_id": a.entity_id, "message": a.message,
            "created_at": a.created_at, "user_name": user_name,
        } for a, user_name in act_rows]

        return {
            "kpis": kpis,
            "projects_by_status": self._count_by_status(Project, PROJECT_STATUSES),
            "tasks_by_status": self._count_by_status(Task, TASK_STATUSES),
            "upcoming": [dict(r) for r in upcoming_rows],
            "my_tasks": [dict(r) for r in my_rows],
            "activity": activity,
        }


def case_stmt(col):
    # not used, kept simple
    return col
