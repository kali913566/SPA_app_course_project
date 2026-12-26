from fastapi import HTTPException, Response
from sqlalchemy.orm import Session

from app.core.config import COOKIE_NAME, COOKIE_SECURE, SESSION_TTL_DAYS
from app.core.security import (
    create_session,
    hash_password,
    new_csrf_token,
    set_csrf_cookie,
    to_public_user,
    verify_password,
)
from app.repositories.activity_repository import ActivityRepository
from app.repositories.auth_repository import AuthRepository
from app.viewmodels.auth import ChangePasswordIn, LoginIn, ProfileUpdateIn, RegisterIn


class AuthService:
    def __init__(self, db: Session):
        self.db = db
        self.repo = AuthRepository(db)
        self.activity = ActivityRepository(db)

    def _set_session_cookie(self, response: Response, token: str):
        response.set_cookie(
            key=COOKIE_NAME,
            value=token,
            max_age=SESSION_TTL_DAYS * 24 * 60 * 60,
            httponly=True,
            secure=COOKIE_SECURE,
            samesite="lax",
            path="/",
        )

    def register(self, payload: RegisterIn, response: Response):
        email = str(payload.email).lower()
        if self.repo.get_user_by_email(email):
            raise HTTPException(409, "Пользователь с таким email уже зарегистрирован")
        user = self.repo.create_user(
            full_name=payload.full_name,
            email=email,
            password_hash=hash_password(payload.password),
            role="employee",
            position=payload.position,
        )
        token = create_session(self.db, user.id)
        self.activity.log(
            user.id, "login", "user", user.id,
            f"Зарегистрирован новый сотрудник «{payload.full_name}»",
        )
        self.db.commit()
        self.db.refresh(user)
        self._set_session_cookie(response, token)
        set_csrf_cookie(response, new_csrf_token())
        return {"user": to_public_user(user)}

    def login(self, payload: LoginIn, response: Response):
        user = self.repo.get_user_by_email(str(payload.email).lower())
        if user is None or not verify_password(payload.password, user.password_hash):
            raise HTTPException(401, "Неверный email или пароль")
        if not user.is_active:
            raise HTTPException(403, "Учётная запись отключена. Обратитесь к администратору")
        token = create_session(self.db, user.id)
        self.activity.log(
            user.id, "login", "user", user.id,
            f"Пользователь «{user.full_name}» вошёл в систему",
        )
        self.db.commit()
        self._set_session_cookie(response, token)
        set_csrf_cookie(response, new_csrf_token())
        return {"user": to_public_user(user)}

    def logout(self, response: Response, session_token: str | None):
        if session_token:
            self.repo.delete_session(session_token)
            self.db.commit()
        response.delete_cookie(COOKIE_NAME, path="/")
        return {"message": "Вы вышли из системы"}

    def update_profile(self, payload: ProfileUpdateIn, user: dict):
        db_user = self.repo.get_user_by_id(user["id"])
        db_user.full_name = payload.full_name
        db_user.position = payload.position
        db_user.phone = payload.phone
        self.db.commit()
        self.db.refresh(db_user)
        return {"user": to_public_user(db_user), "message": "Профиль обновлён"}

    def change_password(self, payload: ChangePasswordIn, user: dict, session_token: str | None):
        db_user = self.repo.get_user_by_id(user["id"])
        if not verify_password(payload.current_password, db_user.password_hash):
            raise HTTPException(400, "Текущий пароль указан неверно")
        if payload.current_password == payload.new_password:
            raise HTTPException(400, "Новый пароль должен отличаться от текущего")
        db_user.password_hash = hash_password(payload.new_password)
        self.repo.delete_user_sessions(user["id"], except_token=session_token or "")
        self.activity.log(
            user["id"], "update", "user", user["id"], "Пользователь изменил пароль"
        )
        self.db.commit()
        return {"message": "Пароль успешно изменён"}
