"""Adaptive assessment request and response API schemas."""

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.domain.curriculum.config import DifficultyLevel, PreferredLanguage, QuestionType


class AssessmentGenerateRequest(BaseModel):
    subject_id: uuid.UUID
    chapter_id: uuid.UUID | None = None
    topic_id: uuid.UUID | None = None
    difficulty: DifficultyLevel = DifficultyLevel.MEDIUM
    question_count: int = Field(default=4, ge=1, le=15)
    question_types: list[QuestionType] = Field(
        default_factory=lambda: [QuestionType.MCQ, QuestionType.NUMERICAL]
    )
    language: PreferredLanguage | None = None
    title: str | None = Field(default=None, max_length=200)


class AnswerOptionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    label: str
    text: str


class QuestionPublicResponse(BaseModel):
    """Question view returned before submission (never leaks expected answer keys)."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    topic_id: uuid.UUID | None = None
    order_index: int
    question_type: str
    difficulty: str
    prompt: str
    topic_name: str
    given_values: dict | None = None
    expected_unit: str | None = None
    max_points: float
    options: list[AnswerOptionResponse] = Field(default_factory=list)


class QuestionReviewedResponse(QuestionPublicResponse):
    """Question view after submission including expected answer and explanation."""

    expected_answer: str
    explanation: str
    submitted_answer: str | None = None
    is_correct: bool | None = None
    score_awarded: float | None = None
    evaluation_method: str | None = None
    feedback: str | None = None


class AssessmentAnswerSubmission(BaseModel):
    question_id: uuid.UUID
    answer: str = Field(min_length=1, max_length=4000)
    time_taken_seconds: int | None = Field(default=None, ge=0, le=7200)


class AssessmentSubmitRequest(BaseModel):
    answers: list[AssessmentAnswerSubmission] = Field(min_length=1)


class BreakdownEntry(BaseModel):
    name: str
    attempts: int
    correct: int
    score: float
    max_score: float
    accuracy_percentage: float


class AssessmentResultResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    assessment_id: uuid.UUID
    total_score: float
    max_score: float
    percentage: float
    correct_count: int
    total_questions: int
    topic_breakdown: list[BreakdownEntry]
    difficulty_breakdown: list[BreakdownEntry]
    summary_feedback: str
    created_at: datetime


class AssessmentResponse(BaseModel):
    id: uuid.UUID
    subject_id: uuid.UUID
    chapter_id: uuid.UUID | None = None
    topic_id: uuid.UUID | None = None
    title: str
    difficulty: str
    status: str
    language: str
    question_count: int
    provider_mode: str
    curriculum_grounded: bool
    created_at: datetime
    submitted_at: datetime | None = None
    questions: list[QuestionPublicResponse | QuestionReviewedResponse] = Field(default_factory=list)
    result: AssessmentResultResponse | None = None


class AssessmentHistoryItem(BaseModel):
    id: uuid.UUID
    subject_id: uuid.UUID
    chapter_id: uuid.UUID | None = None
    topic_id: uuid.UUID | None = None
    title: str
    difficulty: str
    status: str
    question_count: int
    percentage: float | None = None
    total_score: float | None = None
    max_score: float | None = None
    created_at: datetime
    submitted_at: datetime | None = None
