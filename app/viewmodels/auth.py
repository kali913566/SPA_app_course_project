from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from .common import StrictModel

Role = Literal["admin", "manager", "employee"]


class RegisterIn(StrictModel):
    full_name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    position: str = Field(default="", max_length=80)


class LoginIn(StrictModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class ProfileUpdateIn(StrictModel):
    full_name: str = Field(min_length=2, max_length=80)
    position: str = Field(default="", max_length=80)
    phone: str = Field(default="", max_length=30)


class ChangePasswordIn(StrictModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=6, max_length=128)


class UserPublicVM(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str
    role: str
    position: str
    phone: str
    is_active: bool
    created_at: str
