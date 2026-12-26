"""TaskFlow CRM — точка входа FastAPI-приложения.

Запуск:  uvicorn app.main:app --reload
Документация API: http://127.0.0.1:8000/api/docs
"""

import sqlite3
from contextlib import asynccontextmanager
from urllib.parse import urlparse

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.exc import IntegrityError

from app.core.config import CSRF_COOKIE_NAME, FRONTEND_DIR
from app.database import init_db
from app.core.security import new_csrf_token, set_csrf_cookie, validate_csrf
from app.routers import auth, clients, dashboard, projects, tasks, users


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="TaskFlow CRM API",
    description=(
        "REST API внутренней CRM-системы для автоматизации работы компании. "
        "Клиенты, проекты, задачи, сотрудники и статистика."
    ),
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url=None,
    openapi_url="/api/openapi.json",
    lifespan=lifespan,
)


SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}


def is_swagger_request(request: Request) -> bool:
    referer = request.headers.get("referer")
    if not referer:
        return False
    try:
        return urlparse(referer).path.startswith("/api/docs")
    except ValueError:
        return False


@app.middleware("http")
async def security_middleware(request: Request, call_next):
    """CSRF-проверка и общие защитные заголовки."""
    if (
        request.method not in SAFE_METHODS
        and request.url.path.startswith("/api/")
        and not is_swagger_request(request)
    ):
        if not validate_csrf(request):
            response = JSONResponse(
                status_code=403,
                content={
                    "detail": "CSRF-токен отсутствует или недействителен. "
                    "Обновите страницу и повторите действие."
                },
            )
        else:
            response = await call_next(request)
    else:
        response = await call_next(request)

    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    if not request.url.path.startswith("/api/docs"):
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; script-src 'self'; "
            "style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
            "font-src 'self'; connect-src 'self'; base-uri 'self'; "
            "form-action 'self'; frame-ancestors 'none'"
        )

    if request.method in SAFE_METHODS and not request.cookies.get(CSRF_COOKIE_NAME):
        set_csrf_cookie(response, new_csrf_token())

    return response


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    details = []
    for error in exc.errors():
        field = ".".join(
            str(part) for part in error["loc"] if part not in ("body", "query", "path")
        )
        details.append(f"{field}: {error['msg']}" if field else error["msg"])
    return JSONResponse(
        status_code=422,
        content={"detail": "Проверьте заполнение полей. " + "; ".join(details)},
    )


@app.exception_handler(sqlite3.IntegrityError)
async def sqlite_integrity_exception_handler(request: Request, exc: sqlite3.IntegrityError):
    return JSONResponse(
        status_code=409,
        content={
            "detail": "Операция нарушает целостность данных. "
            "Проверьте связанные записи и уникальность полей."
        },
    )


@app.exception_handler(IntegrityError)
async def sa_integrity_exception_handler(request: Request, exc: IntegrityError):
    return JSONResponse(
        status_code=409,
        content={
            "detail": "Операция нарушает целостность данных. "
            "Проверьте связанные записи и уникальность полей."
        },
    )


@app.get("/api/health", tags=["Служебные"])
def health():
    return {"status": "ok", "service": "taskflow-crm"}


app.include_router(auth.router)
app.include_router(users.router)
app.include_router(clients.router)
app.include_router(projects.router)
app.include_router(tasks.router)
app.include_router(dashboard.router)


@app.api_route(
    "/api/{path:path}",
    methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    include_in_schema=False,
)
def api_not_found(path: str):
    raise HTTPException(404, "API-метод не найден")


# SPA: статические файлы и index.html отдаются с корня.
app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
