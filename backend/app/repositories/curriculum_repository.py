"""Curriculum hierarchy repository."""

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.models.curriculum import (
    Chapter,
    CurriculumGrade,
    LearningObjective,
    Subject,
    Topic,
)
from app.db.models.knowledge import CurriculumDocument, KnowledgeChunk


class CurriculumRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def list_grades(self) -> list[CurriculumGrade]:
        result = await self.session.execute(
            select(CurriculumGrade)
            .where(CurriculumGrade.is_active.is_(True))
            .order_by(CurriculumGrade.grade_number.asc())
        )
        return list(result.scalars().all())

    async def get_grade_by_id(self, grade_id: uuid.UUID) -> CurriculumGrade | None:
        result = await self.session.execute(
            select(CurriculumGrade).where(CurriculumGrade.id == grade_id)
        )
        return result.scalar_one_or_none()

    async def get_grade_by_number(self, grade_number: int) -> CurriculumGrade | None:
        result = await self.session.execute(
            select(CurriculumGrade).where(CurriculumGrade.grade_number == grade_number)
        )
        return result.scalar_one_or_none()

    async def list_subjects(
        self,
        *,
        grade_id: uuid.UUID | None = None,
        stream: str | None = None,
    ) -> list[Subject]:
        stmt = select(Subject).order_by(Subject.name.asc())
        if grade_id is not None:
            stmt = stmt.where(Subject.grade_id == grade_id)
        if stream is not None:
            stmt = stmt.where((Subject.stream == stream) | (Subject.is_compulsory.is_(True)))
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def get_subject_by_id(self, subject_id: uuid.UUID) -> Subject | None:
        result = await self.session.execute(select(Subject).where(Subject.id == subject_id))
        return result.scalar_one_or_none()

    async def get_subjects_by_ids(self, subject_ids: list[uuid.UUID]) -> list[Subject]:
        if not subject_ids:
            return []
        result = await self.session.execute(select(Subject).where(Subject.id.in_(subject_ids)))
        return list(result.scalars().all())

    async def list_chapters(self, *, subject_id: uuid.UUID | None = None) -> list[Chapter]:
        stmt = select(Chapter).order_by(Chapter.chapter_number.asc())
        if subject_id is not None:
            stmt = stmt.where(Chapter.subject_id == subject_id)
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def get_chapter_by_id(self, chapter_id: uuid.UUID) -> Chapter | None:
        result = await self.session.execute(select(Chapter).where(Chapter.id == chapter_id))
        return result.scalar_one_or_none()

    async def list_topics(
        self,
        *,
        chapter_id: uuid.UUID | None = None,
        subject_id: uuid.UUID | None = None,
    ) -> list[Topic]:
        stmt = (
            select(Topic)
            .options(selectinload(Topic.learning_objectives))
            .order_by(Topic.display_order.asc())
        )
        if chapter_id is not None:
            stmt = stmt.where(Topic.chapter_id == chapter_id)
        elif subject_id is not None:
            stmt = stmt.join(Chapter, Topic.chapter_id == Chapter.id).where(
                Chapter.subject_id == subject_id
            )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def get_topic_by_id(self, topic_id: uuid.UUID) -> Topic | None:
        result = await self.session.execute(
            select(Topic)
            .options(selectinload(Topic.learning_objectives), selectinload(Topic.chapter))
            .where(Topic.id == topic_id)
        )
        return result.scalar_one_or_none()

    async def get_topics_by_ids(self, topic_ids: list[uuid.UUID]) -> list[Topic]:
        if not topic_ids:
            return []
        result = await self.session.execute(
            select(Topic)
            .options(selectinload(Topic.learning_objectives), selectinload(Topic.chapter))
            .where(Topic.id.in_(topic_ids))
        )
        return list(result.scalars().all())

    async def list_objectives_for_topic(self, topic_id: uuid.UUID) -> list[LearningObjective]:
        result = await self.session.execute(
            select(LearningObjective).where(LearningObjective.topic_id == topic_id)
        )
        return list(result.scalars().all())

    async def list_documents(
        self,
        *,
        grade_id: uuid.UUID | None = None,
        subject_id: uuid.UUID | None = None,
    ) -> list[CurriculumDocument]:
        stmt = select(CurriculumDocument).order_by(CurriculumDocument.created_at.desc())
        if grade_id is not None:
            stmt = stmt.where(CurriculumDocument.grade_id == grade_id)
        if subject_id is not None:
            stmt = stmt.where(CurriculumDocument.subject_id == subject_id)
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def get_document_by_id(
        self,
        document_id: uuid.UUID,
        *,
        include_chunks: bool = False,
    ) -> CurriculumDocument | None:
        stmt = select(CurriculumDocument).where(CurriculumDocument.id == document_id)
        if include_chunks:
            stmt = stmt.options(selectinload(CurriculumDocument.chunks))
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def list_document_chunks(
        self,
        document_id: uuid.UUID,
        *,
        limit: int = 30,
    ) -> list[KnowledgeChunk]:
        stmt = (
            select(KnowledgeChunk)
            .where(KnowledgeChunk.document_id == document_id)
            .order_by(KnowledgeChunk.chunk_index.asc())
            .limit(limit)
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def delete_document(self, document: CurriculumDocument) -> None:
        await self.session.delete(document)
        await self.session.commit()
