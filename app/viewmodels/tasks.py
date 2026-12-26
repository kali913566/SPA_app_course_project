from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from .common import StrictModel

TaskStatus = Literal["todo", "in_progress", "review", "done"]
Priority = Literal["low", "medium", "high"]


class TaskIn(StrictModel):
    title: str = Field(min_length=2, max_length=160)
    description: str = Field(default="", max_length=4000)
    project_id: int = Field(gt=0)
    assignee_id: int | None = Field(default=None, gt=0)
    status: TaskStatus = "todo"
    priority: Priority = "medium"
    due_date: date | None = None


class TaskStatusIn(StrictModel):
    status: TaskStatus


class TaskVM(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str
    project_id: int
    project_title: str | None = None
    client_id: int | None = None
    client_name: str | None = None
    assignee_id: int | None
    assignee_name: str | None = None
    status: str
    priority: str
    due_date: str | None
    created_by: int | None
    created_at: str
    updated_at: str
