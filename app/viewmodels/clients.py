from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from .common import StrictModel

ClientStatus = Literal["active", "archived"]


class ClientIn(StrictModel):
    name: str = Field(min_length=2, max_length=120)
    company: str = Field(default="", max_length=120)
    contact_person: str = Field(default="", max_length=120)
    email: EmailStr | None = None
    phone: str = Field(default="", max_length=40)
    status: ClientStatus = "active"
    notes: str = Field(default="", max_length=2000)


class ClientVM(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    company: str
    contact_person: str
    email: str | None
    phone: str
    status: str
    notes: str
    created_by: int | None
    created_by_name: str | None = None
    created_at: str
    updated_at: str
