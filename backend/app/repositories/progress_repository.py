"""Progress analytics, answer history, and learning recommendations repository."""

import uuid

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.analytics import LearningRecommendation, TopicPerformance
from app.db.models.assessment import Assessment, AssessmentResult, Question, StudentAnswer
from app.db.models.curriculum import Subject, Topic


class ProgressRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def list_student_answer_rows(self, student_id: uuid.UUID) -> list[tuple]:
        stmt = (
            select(StudentAnswer, Question, Assessment)
            .join(Question, StudentAnswer.question_id == Question.id)
            .join(Assessment, StudentAnswer.assessment_id == Assessment.id)
            .where(StudentAnswer.student_id == student_id)
            .order_by(StudentAnswer.created_at.asc())
        )
        result = await self.session.execute(stmt)
        return list(result.all())

    async def list_assessment_results(
        self, student_id: uuid.UUID
    ) -> list[tuple[AssessmentResult, Assessment]]:
        stmt = (
            select(AssessmentResult, Assessment)
            .join(Assessment, AssessmentResult.assessment_id == Assessment.id)
            .where(AssessmentResult.student_id == student_id)
            .order_by(AssessmentResult.created_at.asc())
        )
        result = await self.session.execute(stmt)
        return list(result.all())

    async def replace_topic_performances(
        self, student_id: uuid.UUID, rows: list[TopicPerformance]
    ) -> None:
        await self.session.execute(
            delete(TopicPerformance).where(TopicPerformance.student_id == student_id)
        )
        self.session.add_all(rows)
        await self.session.flush()

    async def list_topic_performances(
        self, student_id: uuid.UUID, *, subject_id: uuid.UUID | None = None
    ) -> list[tuple[TopicPerformance, Topic, Subject]]:
        stmt = (
            select(TopicPerformance, Topic, Subject)
            .join(Topic, TopicPerformance.topic_id == Topic.id)
            .join(Subject, TopicPerformance.subject_id == Subject.id)
            .where(TopicPerformance.student_id == student_id)
            .order_by(TopicPerformance.accuracy_percentage.asc())
        )
        if subject_id is not None:
            stmt = stmt.where(TopicPerformance.subject_id == subject_id)
        result = await self.session.execute(stmt)
        return list(result.all())

    async def replace_pending_recommendations(
        self, student_id: uuid.UUID, rows: list[LearningRecommendation]
    ) -> None:
        await self.session.execute(
            delete(LearningRecommendation).where(
                LearningRecommendation.student_id == student_id,
                LearningRecommendation.status == "pending",
            )
        )
        self.session.add_all(rows)
        await self.session.flush()

    async def list_recommendations(
        self, student_id: uuid.UUID, *, status: str | None = None
    ) -> list[tuple[LearningRecommendation, Topic, Subject]]:
        stmt = (
            select(LearningRecommendation, Topic, Subject)
            .join(Topic, LearningRecommendation.topic_id == Topic.id)
            .join(Subject, LearningRecommendation.subject_id == Subject.id)
            .where(LearningRecommendation.student_id == student_id)
            .order_by(
                LearningRecommendation.priority_score.desc(),
                LearningRecommendation.created_at.desc(),
            )
        )
        if status is not None:
            stmt = stmt.where(LearningRecommendation.status == status)
        result = await self.session.execute(stmt)
        return list(result.all())

    async def get_recommendation(
        self, recommendation_id: uuid.UUID
    ) -> LearningRecommendation | None:
        result = await self.session.execute(
            select(LearningRecommendation).where(LearningRecommendation.id == recommendation_id)
        )
        return result.scalar_one_or_none()
