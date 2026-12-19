"""Personalized learning recommendation service."""

import uuid
from datetime import UTC, datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ForbiddenError, NotFoundError
from app.repositories.curriculum_repository import CurriculumRepository
from app.repositories.progress_repository import ProgressRepository
from app.schemas.recommendation import RecommendationResponse


class RecommendationService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.progress = ProgressRepository(session)
        self.curriculum = CurriculumRepository(session)

    async def list_recommendations(
        self, student_id: uuid.UUID, *, status: str | None = None
    ) -> list[RecommendationResponse]:
        rows = await self.progress.list_recommendations(student_id, status=status)
        return [
            RecommendationResponse(
                id=rec.id,
                subject_id=rec.subject_id,
                subject_name=subject.name,
                topic_id=rec.topic_id,
                topic_title=topic.title,
                learning_objective_id=rec.learning_objective_id,
                recommendation_type=rec.recommendation_type,
                priority=rec.priority,
                priority_score=rec.priority_score,
                reason=rec.reason,
                suggested_activity=rec.suggested_activity,
                target_difficulty=rec.target_difficulty,
                status=rec.status,
                created_at=rec.created_at,
                completed_at=rec.completed_at,
            )
            for rec, topic, subject in rows
        ]

    async def complete_recommendation(
        self, student_id: uuid.UUID, recommendation_id: uuid.UUID
    ) -> RecommendationResponse:
        rec = await self.progress.get_recommendation(recommendation_id)
        if rec is None:
            raise NotFoundError("Recommendation not found.")
        if rec.student_id != student_id:
            raise ForbiddenError("You do not have access to this recommendation.")

        rec.status = "completed"
        rec.completed_at = datetime.now(UTC)
        await self.session.commit()

        topic = await self.curriculum.get_topic_by_id(rec.topic_id)
        subject = await self.curriculum.get_subject_by_id(rec.subject_id)
        return RecommendationResponse(
            id=rec.id,
            subject_id=rec.subject_id,
            subject_name=subject.name if subject else "Unknown",
            topic_id=rec.topic_id,
            topic_title=topic.title if topic else "Unknown",
            learning_objective_id=rec.learning_objective_id,
            recommendation_type=rec.recommendation_type,
            priority=rec.priority,
            priority_score=rec.priority_score,
            reason=rec.reason,
            suggested_activity=rec.suggested_activity,
            target_difficulty=rec.target_difficulty,
            status=rec.status,
            created_at=rec.created_at,
            completed_at=rec.completed_at,
        )
