"""Adaptive assessment, questions, options, student answers, and results models."""

import uuid
from datetime import datetime

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class Assessment(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "assessments"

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
    chapter_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("chapters.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    topic_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("topics.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    difficulty: Mapped[str] = mapped_column(String(16), nullable=False, default="medium")
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="generated")
    language: Mapped[str] = mapped_column(String(16), nullable=False, default="en")
    question_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    provider_mode: Mapped[str] = mapped_column(String(32), nullable=False, default="mock")
    curriculum_grounded: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    exam_mode: Mapped[str] = mapped_column(
        String(32), nullable=False, default="practice", server_default="practice"
    )
    time_limit_minutes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    questions: Mapped[list["Question"]] = relationship(
        back_populates="assessment",
        cascade="all, delete-orphan",
        order_by="Question.order_index.asc()",
    )
    answers: Mapped[list["StudentAnswer"]] = relationship(
        back_populates="assessment",
        cascade="all, delete-orphan",
    )
    result: Mapped["AssessmentResult | None"] = relationship(
        back_populates="assessment",
        uselist=False,
        cascade="all, delete-orphan",
    )


class Question(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "questions"
    __table_args__ = (CheckConstraint("max_points > 0", name="ck_questions_max_points_positive"),)

    assessment_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("assessments.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    topic_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("topics.id", ondelete="SET NULL"),
        index=True,
        nullable=True,
    )
    learning_objective_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("learning_objectives.id", ondelete="SET NULL"),
        nullable=True,
    )
    order_index: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    question_type: Mapped[str] = mapped_column(String(32), nullable=False)
    difficulty: Mapped[str] = mapped_column(String(16), nullable=False, default="medium")
    prompt: Mapped[str] = mapped_column(Text, nullable=False)
    topic_name: Mapped[str] = mapped_column(String(200), nullable=False, default="General")
    given_values: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    expected_answer: Mapped[str] = mapped_column(Text, nullable=False)
    expected_unit: Mapped[str | None] = mapped_column(String(64), nullable=True)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    marking_rubric: Mapped[list[dict] | None] = mapped_column(JSON, nullable=True)
    max_points: Mapped[float] = mapped_column(Float, nullable=False, default=1.0)
    misconception_tag: Mapped[str | None] = mapped_column(String(120), nullable=True)
    section_group: Mapped[str | None] = mapped_column(String(24), nullable=True)
    pyq_pattern_tag: Mapped[str | None] = mapped_column(String(140), nullable=True)

    assessment: Mapped["Assessment"] = relationship(back_populates="questions")
    options: Mapped[list["AnswerOption"]] = relationship(
        back_populates="question",
        cascade="all, delete-orphan",
        order_by="AnswerOption.label.asc()",
    )


class AnswerOption(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "answer_options"
    __table_args__ = (
        UniqueConstraint("question_id", "label", name="uq_answer_options_question_label"),
    )

    question_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("questions.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    label: Mapped[str] = mapped_column(String(8), nullable=False)
    text: Mapped[str] = mapped_column(Text, nullable=False)
    is_correct: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    question: Mapped["Question"] = relationship(back_populates="options")


class StudentAnswer(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "student_answers"
    __table_args__ = (
        UniqueConstraint("assessment_id", "question_id", name="uq_student_answers_pair"),
        CheckConstraint("score_awarded >= 0", name="ck_student_answers_score_non_negative"),
    )

    assessment_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("assessments.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    question_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("questions.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    student_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("students.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    submitted_answer: Mapped[str] = mapped_column(Text, nullable=False)
    is_correct: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    score_awarded: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    max_points: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)
    time_taken_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True)
    evaluation_method: Mapped[str] = mapped_column(
        String(32), default="deterministic", nullable=False
    )
    feedback: Mapped[str] = mapped_column(Text, nullable=False, default="")

    assessment: Mapped["Assessment"] = relationship(back_populates="answers")


class AssessmentResult(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "assessment_results"

    assessment_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("assessments.id", ondelete="CASCADE"),
        unique=True,
        index=True,
        nullable=False,
    )
    student_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("students.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    total_score: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    max_score: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    percentage: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    correct_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_questions: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    topic_breakdown_json: Mapped[list[dict]] = mapped_column(JSON, default=list, nullable=False)
    difficulty_breakdown_json: Mapped[list[dict]] = mapped_column(
        JSON, default=list, nullable=False
    )
    summary_feedback: Mapped[str] = mapped_column(Text, nullable=False, default="")

    assessment: Mapped["Assessment"] = relationship(back_populates="result")
