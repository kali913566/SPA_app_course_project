from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.repositories.activity_repository import ActivityRepository
from app.repositories.client_repository import ClientRepository
from app.repositories.project_repository import ProjectRepository
from app.viewmodels.clients import ClientIn
from app.viewmodels.common import paginate


def _client_to_vm(client, created_by_name=None):
    data = {
        "id": client.id,
        "name": client.name,
        "company": client.company,
        "contact_person": client.contact_person,
        "email": client.email,
        "phone": client.phone,
        "status": client.status,
        "notes": client.notes,
        "created_by": client.created_by,
        "created_by_name": created_by_name,
        "created_at": client.created_at,
        "updated_at": client.updated_at,
    }
    return data


class ClientService:
    def __init__(self, db: Session):
        self.db = db
        self.repo = ClientRepository(db)
        self.projects = ProjectRepository(db)
        self.activity = ActivityRepository(db)

    def list(self, q, status, page, limit):
        rows, total = self.repo.list_clients(q, status, page, limit)
        items = [_client_to_vm(row[0], row[1]) for row in rows]
        return paginate(items, total, page, limit)

    def get(self, client_id: int):
        row = self.repo.get(client_id)
        if row is None:
            raise HTTPException(404, "Клиент не найден")
        return _client_to_vm(row[0], row[1])

    def create(self, payload: ClientIn, user: dict):
        client = self.repo.create(
            name=payload.name,
            company=payload.company,
            contact_person=payload.contact_person,
            email=str(payload.email) if payload.email else None,
            phone=payload.phone,
            status=payload.status,
            notes=payload.notes,
            created_by=user["id"],
        )
        self.activity.log(user["id"], "create", "client", client.id, f"Добавлен клиент «{payload.name}»")
        self.db.commit()
        return self.get(client.id)

    def update(self, client_id: int, payload: ClientIn, user: dict):
        if self.repo.get(client_id) is None:
            raise HTTPException(404, "Клиент не найден")
        client = self.repo.get_entity(client_id)
        client.name = payload.name
        client.company = payload.company
        client.contact_person = payload.contact_person
        client.email = str(payload.email) if payload.email else None
        client.phone = payload.phone
        client.status = payload.status
        client.notes = payload.notes
        self.db.execute(
            __import__('sqlalchemy').text("UPDATE clients SET updated_at = datetime('now') WHERE id = :id"),
            {"id": client_id},
        )
        self.activity.log(user["id"], "update", "client", client_id, f"Обновлён клиент «{payload.name}»")
        self.db.commit()
        return self.get(client_id)

    def delete(self, client_id: int, user: dict):
        row = self.repo.get(client_id)
        if row is None:
            raise HTTPException(404, "Клиент не найден")
        projects_count = self.projects.count_by_client(client_id)
        if projects_count:
            raise HTTPException(
                409,
                f"Нельзя удалить клиента: у него есть проекты ({projects_count}). "
                "Сначала удалите или перенесите проекты.",
            )
        client = row[0]
        self.repo.delete(client)
        self.activity.log(user["id"], "delete", "client", client_id, f"Удалён клиент «{client.name}»")
        self.db.commit()
        return {"message": "Клиент удалён"}
