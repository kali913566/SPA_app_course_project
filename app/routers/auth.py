"""Авторизация, регистрация и профиль текущего пользователя."""

from fastapi import APIRouter, Cookie, Depends, Response
from sqlalchemy.orm import Session

from app.core.config import COOKIE_NAME
from app.core.database import get_db
from app.core.security import get_current_user
from app.services.auth_service import AuthService
from app.viewmodels.auth import ChangePasswordIn, LoginIn, ProfileUpdateIn, RegisterIn

router = APIRouter(prefix="/api/auth", tags=["Авторизация"])


@router.post("/register", status_code=201)
def register(payload: RegisterIn, response: Response, db: Session = Depends(get_db)):
    return AuthService(db).register(payload, response)


@router.post("/login")
def login(payload: LoginIn, response: Response, db: Session = Depends(get_db)):
    return AuthService(db).login(payload, response)


@router.post("/logout")
def logout(
    response: Response,
    db: Session = Depends(get_db),
    session_token: str | None = Cookie(default=None, alias=COOKIE_NAME),
):
    return AuthService(db).logout(response, session_token)


@router.get("/me")
def me(user: dict = Depends(get_current_user)):
    return {"user": user}


@router.put("/me")
def update_profile(
    payload: ProfileUpdateIn,
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user),
):
    return AuthService(db).update_profile(payload, user)


@router.post("/change-password")
def change_password(
    payload: ChangePasswordIn,
    db: Session = Depends(get_db),
    user: dict = Depends(get_current_user),
    session_token: str | None = Cookie(default=None, alias=COOKIE_NAME),
):
    return AuthService(db).change_password(payload, user, session_token)
