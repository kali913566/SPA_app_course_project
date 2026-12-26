from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.client import Client
from app.models.user import User


class ClientRepository:
    def __init__(self, db: Session):
        self.db = db

    def _base_select(self):
        return (
            select(Client, User.full_name.label("created_by_name"))
            .outerjoin(User, User.id == Client.created_by)
        )

    def list_clients(self, q: str, status: str, page: int, limit: int):
        stmt = self._base_select()
        if q.strip():
            pattern = f"%{q.strip().lower()}%"
            stmt = stmt.where(
                or_(
                    func.py_lower(Client.name).like(pattern),
                    func.py_lower(Client.company).like(pattern),
                    func.py_lower(Client.contact_person).like(pattern),
                    func.py_lower(Client.email).like(pattern),
                )
            )
        if status in ("active", "archived"):
            stmt = stmt.where(Client.status == status)

        total = self.db.execute(
            select(func.count()).select_from(stmt.with_only_columns(Client.id).subquery())
        ).scalar_one()
        rows = self.db.execute(
            stmt.order_by(Client.created_at.desc(), Client.id.desc())
            .limit(limit)
            .offset((page - 1) * limit)
        ).all()
        return rows, total

    def get(self, client_id: int):
        row = self.db.execute(
            self._base_select().where(Client.id == client_id)
        ).first()
        return row

    def get_entity(self, client_id: int) -> Client | None:
        return self.db.get(Client, client_id)

    def create(self, **data) -> Client:
        client = Client(**data)
        self.db.add(client)
        self.db.flush()
        return client

    def delete(self, client: Client) -> None:
        self.db.delete(client)
