from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from .common import StrictModel

ProjectStatus = Literal["new", "in_progress", "on_hold", "done", "cancelled"]
Priority = Literal["low", "medium", "high"]


class ProjectIn(StrictModel):
    title: str = Field(min_length=2, max_length=160)
    description: str = Field(default="", max_length=4000)
    client_id: int = Field(gt=0)
    manager_id: int | None = Field(default=None, gt=0)
    status: ProjectStatus = "new"
    priority: Priority = "medium"
    budget: float = Field(default=0, ge=0, le=1_000_000_000)
    start_date: date | None = None
    deadline: date | None = None

    @model_validator(mode="after")
    def validate_dates(self):
        if self.start_date and self.deadline and self.deadline < self.start_date:
            raise ValueError("Дедлайн не может быть раньше даты старта")
        return self


class ProjectVM(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str
    client_id: int
    client_name: str | None = None
    client_company: str | None = None
    manager_id: int | None
    manager_name: str | None = None
    status: str
    priority: str
    budget: float
    start_date: str | None
    deadline: str | None
    created_by: int | None
    created_at: str
    updated_at: str
    tasks_total: int = 0
    tasks_done: int = 0
