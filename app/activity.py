"""Совместимый модуль журнала активности."""

from app.repositories.activity_repository import ActivityRepository


def log_activity(db, user_id, action, entity_type, entity_id, message):
    ActivityRepository(db).log(user_id, action, entity_type, entity_id, message)
