"""Управление сотрудниками (доступно только администратору)."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_admin
from app.services.user_service import UserService
from app.viewmodels.users import UserCreateIn, UserUpdateIn

router = APIRouter(prefix="/api/users", tags=["Сотрудники"])


@router.get("")
def list_users(
    q: str = "",
    role: str = "",
    include_inactive: bool = False,
    page: int = Query(1, ge=1),
    limit: int = Query(50, ge=1, le=100),
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    return UserService(db).list(q, role, include_inactive, page, limit, user)


@router.get("/{user_id}")
def get_user(user_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    return UserService(db).get(user_id)


@router.post("", status_code=201)
def create_user(payload: UserCreateIn, db: Session = Depends(get_db), admin=Depends(require_admin)):
    return UserService(db).create(payload, admin)


@router.put("/{user_id}")
def update_user(user_id: int, payload: UserUpdateIn, db: Session = Depends(get_db), admin=Depends(require_admin)):
    return UserService(db).update(user_id, payload, admin)
