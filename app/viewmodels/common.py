from math import ceil
from typing import Any

from pydantic import BaseModel, ConfigDict


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class PaginatedVM(BaseModel):
    items: list[Any]
    total: int
    page: int
    pages: int
    limit: int


def paginate(items: list, total: int, page: int, limit: int) -> dict:
    return {
        "items": items,
        "total": total,
        "page": page,
        "pages": max(1, ceil(total / limit)) if limit else 1,
        "limit": limit,
    }
