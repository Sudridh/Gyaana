"""Idempotent curriculum document ingestion pipeline."""

import asyncio
import hashlib
import uuid
from dataclasses import dataclass
from pathlib import Path

from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.interfaces.llm_provider import LLMProvider
from app.core.config import Settings
from app.db.models.knowledge import CurriculumDocument, KnowledgeChunk
from app.knowledge.chunking import chunk_segments
from app.knowledge.document_parser import parse_document
from app.knowledge.embeddings import embed_in_batches
from app.repositories.knowledge_repository import KnowledgeRepository


@dataclass(frozen=True, slots=True)
class IngestionResult:
    document: CurriculumDocument
    chunks_created: int
    skipped_duplicate: bool


async def ingest_document_file(
    *,
    session: AsyncSession,
    provider: LLMProvider,
    settings: Settings,
    file_path: Path,
    title: str,
    source_type: str = "open_study_note",
    license_note: str | None = None,
    grade_id: uuid.UUID | None = None,
    subject_id: uuid.UUID | None = None,
    chapter_id: uuid.UUID | None = None,
    topic_id: uuid.UUID | None = None,
    stream: str | None = None,
    language: str = "en",
) -> IngestionResult:
    """Parse, chunk, embed, and persist a curriculum file idempotently by SHA-256 hash."""
    raw_bytes = await asyncio.to_thread(file_path.read_bytes)
    content_hash = hashlib.sha256(raw_bytes).hexdigest()

    repo = KnowledgeRepository(session)
    existing = await repo.get_document_by_hash(content_hash)
    if existing is not None:
        return IngestionResult(document=existing, chunks_created=0, skipped_duplicate=True)

    segments = parse_document(file_path)
    drafts = chunk_segments(
        segments,
        chunk_size_words=settings.rag_chunk_size_words,
        overlap_words=settings.rag_chunk_overlap_words,
    )
    if not drafts:
        raise ValueError(f"No extractable text found in document: {file_path}")

    embedding_inputs = [
        f"{draft.section_title}\n{draft.content}" if draft.section_title else draft.content
        for draft in drafts
    ]
    vectors = await embed_in_batches(provider, embedding_inputs)

    document = await repo.create_document(
        title=title,
        source_filename=file_path.name,
        source_type=source_type,
        license_note=license_note,
        content_hash=content_hash,
        grade_id=grade_id,
        subject_id=subject_id,
        stream=stream,
        language=language,
        total_chunks=len(drafts),
    )

    chunks = [
        KnowledgeChunk(
            document_id=document.id,
            grade_id=grade_id,
            subject_id=subject_id,
            chapter_id=chapter_id,
            topic_id=topic_id,
            stream=stream,
            language=language,
            section_title=draft.section_title,
            page_number=draft.page_number,
            chunk_index=draft.chunk_index,
            content=draft.content,
            token_count=draft.token_count,
            embedding_model=provider.embedding_model_name,
            embedding_json=vector,
            metadata_json=draft.metadata,
        )
        for draft, vector in zip(drafts, vectors, strict=True)
    ]
    await repo.bulk_add_chunks(chunks)
    await session.commit()
    return IngestionResult(document=document, chunks_created=len(chunks), skipped_duplicate=False)
