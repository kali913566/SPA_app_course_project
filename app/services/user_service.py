from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.repositories.activity_repository import ActivityRepository
from app.repositories.auth_repository import AuthRepository
from app.repositories.user_repository import UserRepository
from app.viewmodels.common import paginate
from app.viewmodels.users import UserCreateIn, UserUpdateIn


def _vm(user):
    return {
        "id": user.id,
        "full_name": user.full_name,
        "email": user.email,
        "role": user.role,
        "position": user.position,
        "phone": user.phone,
        "is_active": bool(user.is_active),
        "created_at": user.created_at,
    }


class UserService:
    def __init__(self, db: Session):
        self.db = db
        self.repo = UserRepository(db)
        self.auth_repo = AuthRepository(db)
        self.activity = ActivityRepository(db)

    def list(self, q, role, include_inactive, page, limit, current_user):
        can_see_inactive = current_user["role"] == "admin" and include_inactive
        rows, total = self.repo.list_users(q, role, can_see_inactive, page, limit)
        return paginate([_vm(u) for u in rows], total, page, limit)

    def get(self, user_id: int):
        user = self.repo.get(user_id)
        if not user:
            raise HTTPException(404, "Сотрудник не найден")
        return _vm(user)

    def create(self, payload: UserCreateIn, admin: dict):
        email = str(payload.email).lower()
        if self.repo.get_by_email(email):
            raise HTTPException(409, "Пользователь с таким email уже существует")
        user = self.repo.create(
            full_name=payload.full_name,
            email=email,
            password_hash=hash_password(payload.password),
            role=payload.role,
            position=payload.position,
            phone=payload.phone,
        )
        self.activity.log(admin["id"], "create", "user", user.id, f"Добавлен сотрудник «{payload.full_name}»")
        self.db.commit()
        self.db.refresh(user)
        return _vm(user)

    def update(self, user_id: int, payload: UserUpdateIn, admin: dict):
        target = self.repo.get(user_id)
        if not target:
            raise HTTPException(404, "Сотрудник не найден")
        if user_id == admin["id"]:
            if not payload.is_active:
                raise HTTPException(400, "Нельзя отключить собственную учётную запись")
            if payload.role != "admin":
                raise HTTPException(400, "Нельзя снять с себя роль администратора")
        email = str(payload.email).lower()
        if self.repo.get_by_email(email, exclude_id=user_id):
            raise HTTPException(409, "Пользователь с таким email уже существует")

        target.full_name = payload.full_name
        target.email = email
        target.role = payload.role
        target.position = payload.position
        target.phone = payload.phone
        target.is_active = 1 if payload.is_active else 0
        if payload.password:
            target.password_hash = hash_password(payload.password)
        if not payload.is_active or payload.password:
            self.auth_repo.delete_user_sessions(user_id)
        self.activity.log(admin["id"], "update", "user", user_id, f"Обновлён профиль сотрудника «{target.full_name}»")
        self.db.commit()
        self.db.refresh(target)
        return _vm(target)
