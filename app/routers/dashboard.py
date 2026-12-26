"""Агрегированная статистика для главного экрана (дашборда)."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.services.dashboard_service import DashboardService

router = APIRouter(prefix="/api/dashboard", tags=["Дашборд"])


@router.get("/stats")
def dashboard_stats(db: Session = Depends(get_db), user=Depends(get_current_user)):
    return DashboardService(db).stats(user)
