"""Базовые утилиты репозиториев."""

from datetime import date
from sqlalchemy.orm import Session


def to_date_str(value: date | None) -> str | None:
    return value.isoformat() if value else None
