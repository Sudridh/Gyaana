"""Typed student learning context passed to the AI tutoring and assessment layers."""

import uuid
from dataclasses import dataclass, field


@dataclass(frozen=True, slots=True)
class StudentLearningContext:
    """Compact representation of student state for personalized AI interactions."""

    student_id: uuid.UUID
    display_name: str
    grade_number: int
    grade_name: str
    stream: str
    preferred_language: str
    learning_level: str
    subjects: list[str] = field(default_factory=list)
    academic_goals: list[str] = field(default_factory=list)
    weak_topics: list[str] = field(default_factory=list)
    active_subject: str | None = None
    active_chapter: str | None = None
    active_topic: str | None = None
