from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.activity import ActivityLog
from app.models.user import User


class ActivityRepository:
    def __init__(self, db: Session):
        self.db = db

    def log(self, user_id, action, entity_type, entity_id, message):
        self.db.add(
            ActivityLog(
                user_id=user_id,
                action=action,
                entity_type=entity_type,
                entity_id=entity_id,
                message=message,
            )
        )

    def recent(self, limit: int = 8):
        stmt = (
            select(ActivityLog, User.full_name.label("user_name"))
            .outerjoin(User, User.id == ActivityLog.user_id)
            .where(ActivityLog.action != "login")
            .order_by(ActivityLog.created_at.desc(), ActivityLog.id.desc())
            .limit(limit)
        )
        return self.db.execute(stmt).all()
