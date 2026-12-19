"""Progress analytics and weakness detection API schemas."""

import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class ProgressTimelinePoint(BaseModel):
    assessment_id: uuid.UUID
    title: str
    percentage: float
    submitted_at: datetime


class SubjectProgressItem(BaseModel):
    subject_id: uuid.UUID
    subject_name: str
    subject_code: str
    assessments_completed: int
    questions_attempted: int
    correct_count: int
    total_score: float
    max_score: float
    accuracy_percentage: float


class TopicProgressItem(BaseModel):
    topic_id: uuid.UUID
    topic_title: str
    subject_id: uuid.UUID
    subject_name: str
    attempts_count: int
    correct_count: int
    total_score: float
    max_score: float
    accuracy_percentage: float
    mastery_status: str
    trend: str
    difficulty_stats: dict[str, dict] = Field(default_factory=dict)
    mistake_patterns: list[dict] = Field(default_factory=list)
    last_assessed_at: datetime | None = None


class ProgressOverviewResponse(BaseModel):
    total_assessments_completed: int
    total_questions_attempted: int
    overall_accuracy_percentage: float | None
    has_sufficient_data: bool
    weak_topics: list[TopicProgressItem] = Field(default_factory=list)
    strong_topics: list[TopicProgressItem] = Field(default_factory=list)
    recent_assessments: list[ProgressTimelinePoint] = Field(default_factory=list)
    recommendations_pending: int = 0


class WeaknessesResponse(BaseModel):
    weak_topics: list[TopicProgressItem]
    developing_topics: list[TopicProgressItem]
    insufficient_data_topics: list[TopicProgressItem]
    note: str
