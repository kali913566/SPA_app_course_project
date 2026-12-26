"""Конфигурация приложения и пути к файлам."""

import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent.parent

# Путь к файлу базы данных можно переопределить переменной окружения
# (используется в тестах, чтобы не трогать рабочую базу).
DB_PATH = Path(os.environ.get("TASKFLOW_DB", BASE_DIR / "data" / "taskflow.db"))

SCHEMA_PATH = BASE_DIR / "sql" / "schema.sql"
SEED_PATH = BASE_DIR / "sql" / "seed.sql"
FRONTEND_DIR = BASE_DIR / "frontend"

COOKIE_NAME = "taskflow_session"
CSRF_COOKIE_NAME = "taskflow_csrf"
CSRF_HEADER_NAME = "X-CSRF-Token"
SESSION_TTL_DAYS = 7
# Для локальной разработки cookie передаётся без HTTPS.
# На реальном сервере с HTTPS включите TASKFLOW_COOKIE_SECURE=1.
COOKIE_SECURE = os.environ.get("TASKFLOW_COOKIE_SECURE", "0") == "1"

SQLALCHEMY_DATABASE_URI = f"sqlite:///{DB_PATH}"
