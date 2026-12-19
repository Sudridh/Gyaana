"""Knowledge document and vector chunk repository."""

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.models.knowledge import CurriculumDocument, KnowledgeChunk


class KnowledgeRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get_document_by_hash(self, content_hash: str) -> CurriculumDocument | None:
        result = await self.session.execute(
            select(CurriculumDocument).where(CurriculumDocument.content_hash == content_hash)
        )
        return result.scalar_one_or_none()

    async def create_document(
        self,
        *,
        title: str,
        source_filename: str,
        source_type: str,
        license_note: str | None,
        content_hash: str,
        grade_id: uuid.UUID | None,
        subject_id: uuid.UUID | None,
        stream: str | None,
        language: str,
        total_chunks: int,
    ) -> CurriculumDocument:
        doc = CurriculumDocument(
            title=title,
            source_filename=source_filename,
            source_type=source_type,
            license_note=license_note,
            content_hash=content_hash,
            grade_id=grade_id,
            subject_id=subject_id,
            stream=stream,
            language=language,
            total_chunks=total_chunks,
        )
        self.session.add(doc)
        await self.session.flush()
        return doc

    async def bulk_add_chunks(self, chunks: list[KnowledgeChunk]) -> None:
        self.session.add_all(chunks)
        await self.session.flush()

    async def list_chunks_filtered(
        self,
        *,
        grade_id: uuid.UUID | None = None,
        subject_id: uuid.UUID | None = None,
        stream: str | None = None,
        language: str | None = None,
    ) -> list[KnowledgeChunk]:
        stmt = select(KnowledgeChunk).options(selectinload(KnowledgeChunk.document))
        if grade_id is not None:
            stmt = stmt.where(KnowledgeChunk.grade_id == grade_id)
        if subject_id is not None:
            stmt = stmt.where(KnowledgeChunk.subject_id == subject_id)
        if stream is not None:
            stmt = stmt.where((KnowledgeChunk.stream == stream) | (KnowledgeChunk.stream.is_(None)))
        if language is not None:
            stmt = stmt.where(KnowledgeChunk.language == language)
        result = await self.session.execute(stmt)
        return list(result.scalars().all())
