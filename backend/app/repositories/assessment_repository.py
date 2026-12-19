"""Assessment, question, option, answer, and result repository."""

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.models.assessment import (
    AnswerOption,
    Assessment,
    AssessmentResult,
    Question,
    StudentAnswer,
)


class AssessmentRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get_by_id(self, assessment_id: uuid.UUID) -> Assessment | None:
        stmt = (
            select(Assessment)
            .execution_options(populate_existing=True)
            .options(
                selectinload(Assessment.questions).selectinload(Question.options),
                selectinload(Assessment.answers),
                selectinload(Assessment.result),
            )
            .where(Assessment.id == assessment_id)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def list_for_student(
        self,
        student_id: uuid.UUID,
        *,
        subject_id: uuid.UUID | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> list[Assessment]:
        stmt = (
            select(Assessment)
            .options(selectinload(Assessment.result))
            .where(Assessment.student_id == student_id)
            .order_by(Assessment.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
        if subject_id is not None:
            stmt = stmt.where(Assessment.subject_id == subject_id)
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def create_assessment(self, assessment: Assessment) -> Assessment:
        self.session.add(assessment)
        await self.session.flush()
        return assessment

    async def add_question_with_options(
        self, question: Question, options: list[AnswerOption]
    ) -> Question:
        self.session.add(question)
        await self.session.flush()
        for opt in options:
            opt.question_id = question.id
            self.session.add(opt)
        await self.session.flush()
        return question

    async def add_answers_and_result(
        self, answers: list[StudentAnswer], result: AssessmentResult
    ) -> None:
        self.session.add_all(answers)
        self.session.add(result)
        await self.session.flush()
