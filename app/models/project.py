from sqlalchemy import text, CheckConstraint, Float, ForeignKey, Index, Integer, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Project(Base):
    __tablename__ = "projects"
    __table_args__ = (
        CheckConstraint(
            "status IN ('new', 'in_progress', 'on_hold', 'done', 'cancelled')",
            name="ck_projects_status",
        ),
        CheckConstraint("priority IN ('low', 'medium', 'high')", name="ck_projects_priority"),
        CheckConstraint("budget >= 0", name="ck_projects_budget"),
        Index("idx_projects_client", "client_id"),
        Index("idx_projects_manager", "manager_id"),
        Index("idx_projects_status", "status"),
        Index("idx_projects_deadline", "deadline"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    client_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("clients.id", ondelete="RESTRICT"), nullable=False
    )
    manager_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    status: Mapped[str] = mapped_column(Text, nullable=False, default="new")
    priority: Mapped[str] = mapped_column(Text, nullable=False, default="medium")
    budget: Mapped[float] = mapped_column(Float, nullable=False, default=0)
    start_date: Mapped[str | None] = mapped_column(Text, nullable=True)
    deadline: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[str] = mapped_column(Text, nullable=False, server_default=text("(datetime('now'))"))
    updated_at: Mapped[str] = mapped_column(Text, nullable=False, server_default=text("(datetime('now'))"))

    client = relationship("Client", back_populates="projects")
    manager = relationship("User", foreign_keys=[manager_id])
    tasks = relationship("Task", back_populates="project", cascade="all, delete-orphan")
