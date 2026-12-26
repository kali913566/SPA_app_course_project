from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.user import User


class UserRepository:
    def __init__(self, db: Session):
        self.db = db

    def list_users(self, q: str, role: str, include_inactive: bool, page: int, limit: int):
        stmt = select(User)
        if q.strip():
            pattern = f"%{q.strip().lower()}%"
            stmt = stmt.where(
                or_(
                    func.py_lower(User.full_name).like(pattern),
                    func.py_lower(User.email).like(pattern),
                    func.py_lower(User.position).like(pattern),
                )
            )
        if role:
            stmt = stmt.where(User.role == role)
        if not include_inactive:
            stmt = stmt.where(User.is_active == 1)

        count_stmt = select(func.count()).select_from(stmt.subquery())
        total = self.db.execute(count_stmt).scalar_one()
        rows = self.db.execute(
            stmt.order_by(User.is_active.desc(), User.full_name.asc())
            .limit(limit)
            .offset((page - 1) * limit)
        ).scalars().all()
        return rows, total

    def get(self, user_id: int) -> User | None:
        return self.db.get(User, user_id)

    def get_by_email(self, email: str, exclude_id: int | None = None) -> User | None:
        stmt = select(User).where(User.email.ilike(email))
        if exclude_id is not None:
            stmt = stmt.where(User.id != exclude_id)
        return self.db.execute(stmt).scalar_one_or_none()

    def create(self, **data) -> User:
        user = User(**data)
        self.db.add(user)
        self.db.flush()
        return user
