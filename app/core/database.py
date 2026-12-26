"""SQLAlchemy-подключение, сессии и инициализация базы данных."""

from collections.abc import Iterator

from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import Session, declarative_base, sessionmaker

from .config import DB_PATH, SCHEMA_PATH, SEED_PATH, SQLALCHEMY_DATABASE_URI

engine = create_engine(
    SQLALCHEMY_DATABASE_URI,
    connect_args={"check_same_thread": False, "timeout": 10},
    future=True,
)

SessionLocal = sessionmaker(
    bind=engine,
    autocommit=False,
    autoflush=False,
    expire_on_commit=False,
    future=True,
)

Base = declarative_base()


@event.listens_for(engine, "connect")
def _configure_sqlite(dbapi_connection, connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys = ON")
    # SQLite не умеет lower() для кириллицы — регистрируем Unicode-функцию
    # для регистронезависимого поиска.
    dbapi_connection.create_function(
        "py_lower",
        1,
        lambda value: value.lower() if isinstance(value, str) else value,
    )
    cursor.close()


def get_db() -> Iterator[Session]:
    """FastAPI-зависимость: сессия SQLAlchemy на один запрос."""
    db = SessionLocal()
    try:
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def init_db() -> None:
    """Создаёт таблицы и заполняет базу демо-данными при первом запуске."""
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)

    with engine.begin() as conn:
        conn.execute(text("PRAGMA journal_mode = WAL"))
        conn.connection.executescript(SCHEMA_PATH.read_text(encoding="utf-8"))
        users_count = conn.execute(text("SELECT COUNT(*) FROM users")).scalar_one()
        if users_count == 0:
            conn.connection.executescript(SEED_PATH.read_text(encoding="utf-8"))
