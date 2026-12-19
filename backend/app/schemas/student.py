"""Student profile API schemas."""

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.domain.curriculum.config import AcademicStream, LearningLevel, PreferredLanguage


class StudentSubjectSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    code: str
    name: str
    stream: str
    is_compulsory: bool


class StudentCreateRequest(BaseModel):
    display_name: str = Field(min_length=1, max_length=120)
    grade_id: uuid.UUID
    stream: AcademicStream = AcademicStream.SCIENCE
    subject_ids: list[uuid.UUID] = Field(default_factory=list)
    preferred_language: PreferredLanguage = PreferredLanguage.ENGLISH
    learning_level: LearningLevel = LearningLevel.INTERMEDIATE
    academic_goals: list[str] = Field(default_factory=list, max_length=10)


class StudentUpdateRequest(BaseModel):
    display_name: str | None = Field(default=None, min_length=1, max_length=120)
    grade_id: uuid.UUID | None = None
    stream: AcademicStream | None = None
    subject_ids: list[uuid.UUID] | None = None
    preferred_language: PreferredLanguage | None = None
    learning_level: LearningLevel | None = None
    academic_goals: list[str] | None = Field(default=None, max_length=10)


class StudentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    auth_user_id: uuid.UUID
    display_name: str
    grade_id: uuid.UUID
    grade_number: int
    grade_name: str
    stream: str
    preferred_language: str
    learning_level: str
    academic_goals: list[str]
    subjects: list[StudentSubjectSummary]
    created_at: datetime
    updated_at: datetime
