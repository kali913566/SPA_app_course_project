from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models.auth import SessionToken
from app.models.user import User


class AuthRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_user_by_email(self, email: str) -> User | None:
        return self.db.execute(
            select(User).where(User.email.ilike(email))
        ).scalar_one_or_none()

    def get_user_by_id(self, user_id: int) -> User | None:
        return self.db.get(User, user_id)

    def create_user(self, **data) -> User:
        user = User(**data)
        self.db.add(user)
        self.db.flush()
        return user

    def delete_session(self, token: str) -> None:
        self.db.execute(delete(SessionToken).where(SessionToken.token == token))

    def delete_user_sessions(self, user_id: int, except_token: str | None = None) -> None:
        stmt = delete(SessionToken).where(SessionToken.user_id == user_id)
        if except_token:
            stmt = stmt.where(SessionToken.token != except_token)
        self.db.execute(stmt)

    def get_user_by_session(self, token: str, now_str: str):
        stmt = (
            select(User, SessionToken)
            .join(SessionToken, SessionToken.user_id == User.id)
            .where(SessionToken.token == token, SessionToken.expires_at > now_str)
        )
        return self.db.execute(stmt).first()
