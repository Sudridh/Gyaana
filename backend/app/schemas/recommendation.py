"""Personalized learning recommendation API schemas."""

import uuid
from datetime import datetime

from pydantic import BaseModel


class RecommendationResponse(BaseModel):
    id: uuid.UUID
    subject_id: uuid.UUID
    subject_name: str
    topic_id: uuid.UUID
    topic_title: str
    learning_objective_id: uuid.UUID | None = None
    recommendation_type: str
    priority: str
    priority_score: int
    reason: str
    suggested_activity: str
    target_difficulty: str
    status: str
    created_at: datetime
    completed_at: datetime | None = None
