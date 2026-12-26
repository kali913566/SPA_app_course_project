"""Совместимый слой доступа к БД.

Внутри используется SQLAlchemy (engine/session), но модуль сохраняет
интерфейс, ожидаемый тестами и старыми импортами: DB_PATH, init_db, get_db.
"""

from collections.abc import Iterator

from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.core import config as core_config
from app.core import database as core_db

# Совместимость: тесты monkeypatch-атрибут DB_PATH этого модуля.
DB_PATH = core_config.DB_PATH


def _sync_paths() -> None:
    core_config.DB_PATH = DB_PATH
    core_db.DB_PATH = DB_PATH

    try:
        core_db.engine.dispose()
    except Exception:
        pass

    uri = f"sqlite:///{DB_PATH}"
    core_db.engine = create_engine(
        uri,
        connect_args={"check_same_thread": False, "timeout": 10},
        future=True,
    )

    @event.listens_for(core_db.engine, "connect")
    def _configure_sqlite(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys = ON")
        dbapi_connection.create_function(
            "py_lower",
            1,
            lambda value: value.lower() if isinstance(value, str) else value,
        )
        cursor.close()

    core_db.SessionLocal = sessionmaker(
        bind=core_db.engine,
        autocommit=False,
        autoflush=False,
        expire_on_commit=False,
        future=True,
    )


def init_db() -> None:
    _sync_paths()
    core_db.init_db()


def get_db() -> Iterator[Session]:
    # init_db в lifespan приложения синхронизирует пути; здесь только выдаём сессию.
    db = core_db.SessionLocal()
    try:
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def connect():
    raise RuntimeError("Используйте SQLAlchemy-сессию через get_db()")
