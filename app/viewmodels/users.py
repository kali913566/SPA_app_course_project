from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from .common import StrictModel

Role = Literal["admin", "manager", "employee"]


class UserCreateIn(StrictModel):
    full_name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)
    role: Role = "employee"
    position: str = Field(default="", max_length=80)
    phone: str = Field(default="", max_length=30)


class UserUpdateIn(StrictModel):
    full_name: str = Field(min_length=2, max_length=80)
    email: EmailStr
    role: Role
    position: str = Field(default="", max_length=80)
    phone: str = Field(default="", max_length=30)
    is_active: bool = True
    password: str | None = Field(default=None, min_length=6, max_length=128)


class UserVM(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str
    role: str
    position: str
    phone: str
    is_active: bool
    created_at: str
