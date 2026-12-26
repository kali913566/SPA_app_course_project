"""Справочники статусов и ролей (используются в сообщениях журнала)."""

ROLE_LABELS = {
    "admin": "Администратор",
    "manager": "Менеджер",
    "employee": "Сотрудник",
}

PROJECT_STATUS_LABELS = {
    "new": "Новый",
    "in_progress": "В работе",
    "on_hold": "Приостановлен",
    "done": "Завершён",
    "cancelled": "Отменён",
}

TASK_STATUS_LABELS = {
    "todo": "К выполнению",
    "in_progress": "В работе",
    "review": "На проверке",
    "done": "Готово",
}
