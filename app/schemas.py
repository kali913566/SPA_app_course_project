"""Совместимый модуль схем: реэкспорт viewmodels (MVVM)."""

from app.viewmodels.auth import ChangePasswordIn, LoginIn, ProfileUpdateIn, RegisterIn
from app.viewmodels.clients import ClientIn
from app.viewmodels.projects import ProjectIn
from app.viewmodels.tasks import TaskIn, TaskStatusIn
from app.viewmodels.users import UserCreateIn, UserUpdateIn

__all__ = [
    "RegisterIn",
    "LoginIn",
    "ProfileUpdateIn",
    "ChangePasswordIn",
    "ClientIn",
    "ProjectIn",
    "TaskIn",
    "TaskStatusIn",
    "UserCreateIn",
    "UserUpdateIn",
]
