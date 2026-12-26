"""Сквозные проверки основных сценариев REST API."""

from conftest import login


def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_login_me_and_logout(client):
    user = login(client, "manager@taskflow.ru", "manager123")
    assert user["role"] == "manager"

    me = client.get("/api/auth/me")
    assert me.status_code == 200
    assert me.json()["user"]["email"] == "manager@taskflow.ru"

    assert client.post("/api/auth/logout").status_code == 200
    assert client.get("/api/auth/me").status_code == 401


def test_csrf_protection(client):
    """Изменяющий запрос без CSRF-заголовка или с чужим токеном отклоняется."""
    login(client, "manager@taskflow.ru", "manager123")

    missing = client.raw.post(
        "/api/clients",
        json={"name": "Без CSRF", "company": "Тест"},
    )
    assert missing.status_code == 403
    assert "CSRF" in missing.json()["detail"]

    wrong = client.raw.post(
        "/api/clients",
        json={"name": "Неверный CSRF", "company": "Тест"},
        headers={"X-CSRF-Token": "forged-token"},
    )
    assert wrong.status_code == 403
    assert "CSRF" in wrong.json()["detail"]

    # С правильным токеном запрос проходит.
    allowed = client.post(
        "/api/clients",
        json={"name": "С CSRF", "company": "Тест"},
    )
    assert allowed.status_code == 201


def test_csrf_token_rotates_after_login(client):
    client.get("/api/health")
    before = client.raw.cookies.get("taskflow_csrf")
    assert before

    login(client, "manager@taskflow.ru", "manager123")
    after = client.raw.cookies.get("taskflow_csrf")
    assert after and after != before


def test_login_rejects_wrong_password(client):
    response = client.post(
        "/api/auth/login",
        json={"email": "admin@taskflow.ru", "password": "wrong-password"},
    )
    assert response.status_code == 401


def test_registration_creates_employee(client):
    response = client.post(
        "/api/auth/register",
        json={
            "full_name": "Новый Сотрудник",
            "email": "new.person@taskflow.ru",
            "password": "secret123",
            "position": "Стажёр",
        },
    )
    assert response.status_code == 201
    assert response.json()["user"]["role"] == "employee"

    duplicate = client.post(
        "/api/auth/register",
        json={
            "full_name": "Новый Сотрудник",
            "email": "new.person@taskflow.ru",
            "password": "secret123",
            "position": "",
        },
    )
    assert duplicate.status_code == 409


def test_employee_cannot_manage_clients(client, employee):
    assert client.get("/api/clients").status_code == 200

    response = client.post(
        "/api/clients",
        json={"name": "Запрещённый клиент", "company": "Тест"},
    )
    assert response.status_code == 403


def test_manager_client_crud_and_search(client, manager):
    created = client.post(
        "/api/clients",
        json={
            "name": "ООО «Проверка API»",
            "company": "Проверка",
            "contact_person": "Пётр Тестов",
            "email": "api@test.ru",
            "phone": "+7 900 000-00-00",
            "status": "active",
            "notes": "Создан в тесте",
        },
    )
    assert created.status_code == 201, created.text
    client_id = created.json()["id"]

    # Поиск регистронезависимый и работает с кириллицей.
    found = client.get("/api/clients", params={"q": "проверка api"})
    assert found.status_code == 200
    assert found.json()["total"] == 1

    updated = client.put(
        f"/api/clients/{client_id}",
        json={
            "name": "ООО «Проверка API»",
            "company": "Проверка",
            "contact_person": "Иван Обновлённый",
            "email": None,
            "phone": "",
            "status": "archived",
            "notes": "",
        },
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "archived"

    deleted = client.delete(f"/api/clients/{client_id}")
    assert deleted.status_code == 200
    assert client.get(f"/api/clients/{client_id}").status_code == 404


def test_client_with_projects_cannot_be_deleted(client, manager):
    response = client.delete("/api/clients/1")
    assert response.status_code == 409
    assert "проекты" in response.json()["detail"]


def test_project_and_task_validation(client, manager):
    invalid = client.post(
        "/api/projects",
        json={
            "title": "Проект с плохими датами",
            "client_id": 1,
            "start_date": "2026-12-31",
            "deadline": "2026-01-01",
        },
    )
    assert invalid.status_code == 422

    project = client.post(
        "/api/projects",
        json={
            "title": "Проект для теста задач",
            "client_id": 1,
            "manager_id": 2,
            "status": "new",
            "priority": "medium",
            "budget": 1000,
            "start_date": "2026-11-01",
            "deadline": "2026-12-01",
        },
    )
    assert project.status_code == 201, project.text
    project_id = project.json()["id"]

    task = client.post(
        "/api/tasks",
        json={
            "title": "Задача в тестовом проекте",
            "project_id": project_id,
            "assignee_id": 4,
            "status": "todo",
            "priority": "high",
            "due_date": "2026-11-20",
        },
    )
    assert task.status_code == 201, task.text
    task_id = task.json()["id"]

    # Удаление проекта каскадно удаляет его задачи.
    assert client.delete(f"/api/projects/{project_id}").status_code == 200
    assert client.get(f"/api/tasks/{task_id}").status_code == 404


def test_employee_task_ownership(client, employee):
    # Задача 4 назначена другому сотруднику и создана менеджером.
    forbidden = client.put(
        "/api/tasks/4",
        json={
            "title": "Чужая задача",
            "project_id": 1,
            "assignee_id": 4,
            "status": "todo",
            "priority": "medium",
        },
    )
    assert forbidden.status_code == 403

    # Задача 3 назначена текущему сотруднику (id = 3).
    allowed = client.patch("/api/tasks/3/status", json={"status": "review"})
    assert allowed.status_code == 200
    assert allowed.json()["status"] == "review"


def test_admin_can_manage_users(client, admin):
    created = client.post(
        "/api/users",
        json={
            "full_name": "Тестовый Менеджер",
            "email": "api.manager@taskflow.ru",
            "password": "secret123",
            "role": "manager",
            "position": "Менеджер",
            "phone": "",
        },
    )
    assert created.status_code == 201, created.text
    user_id = created.json()["id"]

    updated = client.put(
        f"/api/users/{user_id}",
        json={
            "full_name": "Тестовый Менеджер",
            "email": "api.manager@taskflow.ru",
            "role": "employee",
            "position": "Сотрудник",
            "phone": "",
            "is_active": False,
            "password": None,
        },
    )
    assert updated.status_code == 200
    assert updated.json()["role"] == "employee"
    assert updated.json()["is_active"] is False


def test_employee_cannot_manage_users(client, employee):
    response = client.post(
        "/api/users",
        json={
            "full_name": "Нельзя Создать",
            "email": "forbidden@taskflow.ru",
            "password": "secret123",
            "role": "admin",
        },
    )
    assert response.status_code == 403


def test_search_does_not_allow_sql_injection(client, manager):
    response = client.get("/api/clients", params={"q": "' OR 1=1 --"})
    assert response.status_code == 200
    assert response.json()["total"] == 0


def test_tasks_pagination(client, manager):
    first = client.get("/api/tasks", params={"page": 1, "limit": 5})
    second = client.get("/api/tasks", params={"page": 2, "limit": 5})

    assert first.status_code == second.status_code == 200
    assert first.json()["pages"] > 1
    assert len(first.json()["items"]) == 5
    first_ids = {item["id"] for item in first.json()["items"]}
    second_ids = {item["id"] for item in second.json()["items"]}
    assert first_ids.isdisjoint(second_ids)


def test_dashboard_stats(client, manager):
    response = client.get("/api/dashboard/stats")
    assert response.status_code == 200
    data = response.json()
    assert set(data) == {
        "kpis",
        "projects_by_status",
        "tasks_by_status",
        "upcoming",
        "my_tasks",
        "activity",
    }
    assert data["kpis"]["clients"] == 6  # один клиент в архиве
    assert len(data["projects_by_status"]) == 5
    assert len(data["tasks_by_status"]) == 4
