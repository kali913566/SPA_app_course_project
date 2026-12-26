"""Общие фикстуры для тестов API.

Каждый тест получает чистую базу SQLite с демо-данными,
поэтому рабочая база data/taskflow.db не изменяется.
"""

import os
import tempfile

# Значение по умолчанию на случай, если приложение импортируется
# до создания временной базы в фикстуре.
os.environ.setdefault(
    "TASKFLOW_DB",
    os.path.join(tempfile.mkdtemp(prefix="taskflow-tests-"), "bootstrap.db"),
)

import pytest
from fastapi.testclient import TestClient

from app import database
from app.main import app

SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}


class CsrfTestClient:
    """Обёртка над TestClient, которая имитирует браузер:

    - получает CSRF-cookie обычным GET-запросом;
    - добавляет заголовок X-CSRF-Token к изменяющим запросам;
    - обновляет токен после входа (сервер его ротирует).
    """

    def __init__(self, client: TestClient):
        self.raw = client
        self.token = ""

    def _get_token(self) -> str:
        if not self.token:
            self.raw.get("/api/health")
            self.token = self.raw.cookies.get("taskflow_csrf", "")
        return self.token

    def request(self, method: str, url: str, **kwargs):
        method = method.upper()
        if method not in SAFE_METHODS:
            headers = dict(kwargs.pop("headers", {}) or {})
            headers.setdefault("X-CSRF-Token", self._get_token())
            kwargs["headers"] = headers

        response = self.raw.request(method, url, **kwargs)

        rotated = response.cookies.get("taskflow_csrf")
        if rotated:
            self.token = rotated
        return response

    def get(self, url, **kwargs):
        return self.request("GET", url, **kwargs)

    def post(self, url, **kwargs):
        return self.request("POST", url, **kwargs)

    def put(self, url, **kwargs):
        return self.request("PUT", url, **kwargs)

    def patch(self, url, **kwargs):
        return self.request("PATCH", url, **kwargs)

    def delete(self, url, **kwargs):
        return self.request("DELETE", url, **kwargs)


@pytest.fixture()
def client(tmp_path, monkeypatch):
    db_path = tmp_path / "test.db"
    monkeypatch.setattr(database, "DB_PATH", db_path)

    with TestClient(app) as test_client:
        yield CsrfTestClient(test_client)


def login(client, email, password):
    response = client.post(
        "/api/auth/login", json={"email": email, "password": password}
    )
    assert response.status_code == 200, response.text
    return response.json()["user"]


@pytest.fixture()
def admin(client):
    return login(client, "admin@taskflow.ru", "admin123")


@pytest.fixture()
def manager(client):
    return login(client, "manager@taskflow.ru", "manager123")


@pytest.fixture()
def employee(client):
    return login(client, "employee@taskflow.ru", "employee123")
