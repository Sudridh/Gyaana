"""Persistent student progress tracking for NEB final exam roadmap units."""

import uuid

from sqlalchemy import ForeignKey, Integer, String, Text, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class RoadmapProgress(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "roadmap_progress"
    __table_args__ = (
        UniqueConstraint(
            "student_id",
            "grade_number",
            "subject_code",
            "unit_slug",
            name="uq_roadmap_progress_student_unit",
        ),
    )

    student_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("students.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    grade_number: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    subject_code: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    unit_slug: Mapped[str] = mapped_column(String(80), nullable=False)
    status: Mapped[str] = mapped_column(String(24), default="not_started", nullable=False)
    confidence_level: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
