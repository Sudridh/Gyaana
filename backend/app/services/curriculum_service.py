"""Curriculum read and lookup service."""

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ForbiddenError, NotFoundError
from app.repositories.curriculum_repository import CurriculumRepository
from app.schemas.curriculum import (
    ChapterResponse,
    CurriculumDocumentResponse,
    DocumentChunksResponse,
    GradeResponse,
    KnowledgeChunkPreviewResponse,
    SubjectResponse,
    TopicResponse,
)


class CurriculumService:
    def __init__(self, session: AsyncSession) -> None:
        self.repo = CurriculumRepository(session)

    async def list_grades(self) -> list[GradeResponse]:
        grades = await self.repo.list_grades()
        return [GradeResponse.model_validate(g) for g in grades]

    async def list_subjects(
        self,
        *,
        grade_id: uuid.UUID | None = None,
        stream: str | None = None,
    ) -> list[SubjectResponse]:
        subjects = await self.repo.list_subjects(grade_id=grade_id, stream=stream)
        return [SubjectResponse.model_validate(s) for s in subjects]

    async def list_chapters(self, *, subject_id: uuid.UUID | None = None) -> list[ChapterResponse]:
        if subject_id is not None and await self.repo.get_subject_by_id(subject_id) is None:
            raise NotFoundError("Subject not found.")
        chapters = await self.repo.list_chapters(subject_id=subject_id)
        return [ChapterResponse.model_validate(c) for c in chapters]

    async def list_topics(
        self,
        *,
        chapter_id: uuid.UUID | None = None,
        subject_id: uuid.UUID | None = None,
    ) -> list[TopicResponse]:
        if chapter_id is not None and await self.repo.get_chapter_by_id(chapter_id) is None:
            raise NotFoundError("Chapter not found.")
        topics = await self.repo.list_topics(chapter_id=chapter_id, subject_id=subject_id)
        return [TopicResponse.model_validate(t) for t in topics]

    async def list_documents(
        self,
        *,
        grade_id: uuid.UUID | None = None,
        subject_id: uuid.UUID | None = None,
    ) -> list[CurriculumDocumentResponse]:
        docs = await self.repo.list_documents(grade_id=grade_id, subject_id=subject_id)
        return [CurriculumDocumentResponse.model_validate(d) for d in docs]

    async def get_document_chunks(
        self,
        document_id: uuid.UUID,
        *,
        limit: int = 30,
    ) -> DocumentChunksResponse:
        doc = await self.repo.get_document_by_id(document_id)
        if doc is None:
            raise NotFoundError("Document not found.")
        chunks = await self.repo.list_document_chunks(document_id, limit=limit)
        return DocumentChunksResponse(
            document=CurriculumDocumentResponse.model_validate(doc),
            chunks=[KnowledgeChunkPreviewResponse.model_validate(c) for c in chunks],
        )

    async def delete_document(self, document_id: uuid.UUID) -> None:
        doc = await self.repo.get_document_by_id(document_id, include_chunks=True)
        if doc is None:
            raise NotFoundError("Document not found.")
        if doc.source_type != "uploaded_study_note":
            raise ForbiddenError("Built-in NEB curriculum study notes cannot be deleted.")
        await self.repo.delete_document(doc)
