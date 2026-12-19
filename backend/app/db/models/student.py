"""Student profile and enrolled subjects models."""

import uuid

from sqlalchemy import JSON, ForeignKey, String, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class Student(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "students"

    auth_user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        unique=True,
        index=True,
        nullable=False,
    )
    display_name: Mapped[str] = mapped_column(String(120), nullable=False)
    grade_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("curriculum_grades.id", ondelete="RESTRICT"),
        index=True,
        nullable=False,
    )
    stream: Mapped[str] = mapped_column(String(32), nullable=False, default="general")
    preferred_language: Mapped[str] = mapped_column(String(16), nullable=False, default="en")
    learning_level: Mapped[str] = mapped_column(String(32), nullable=False, default="intermediate")
    academic_goals: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)

    grade = relationship("CurriculumGrade", lazy="selectin")
    subject_enrollments: Mapped[list["StudentSubject"]] = relationship(
        back_populates="student",
        cascade="all, delete-orphan",
    )


class StudentSubject(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "student_subjects"
    __table_args__ = (
        UniqueConstraint("student_id", "subject_id", name="uq_student_subjects_pair"),
    )

    student_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("students.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    subject_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("subjects.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )

    student: Mapped["Student"] = relationship(back_populates="subject_enrollments")
    subject = relationship("Subject", lazy="selectin")
