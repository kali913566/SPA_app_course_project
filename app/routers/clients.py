"""CRUD клиентов компании."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, require_manager
from app.services.client_service import ClientService
from app.viewmodels.clients import ClientIn

router = APIRouter(prefix="/api/clients", tags=["Клиенты"])


@router.get("")
def list_clients(
    q: str = "",
    status: str = "",
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db),
    user=Depends(get_current_user),
):
    return ClientService(db).list(q, status, page, limit)


@router.get("/{client_id}")
def get_client(client_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    return ClientService(db).get(client_id)


@router.post("", status_code=201)
def create_client(payload: ClientIn, db: Session = Depends(get_db), user=Depends(require_manager)):
    return ClientService(db).create(payload, user)


@router.put("/{client_id}")
def update_client(client_id: int, payload: ClientIn, db: Session = Depends(get_db), user=Depends(require_manager)):
    return ClientService(db).update(client_id, payload, user)


@router.delete("/{client_id}")
def delete_client(client_id: int, db: Session = Depends(get_db), user=Depends(require_manager)):
    return ClientService(db).delete(client_id, user)
