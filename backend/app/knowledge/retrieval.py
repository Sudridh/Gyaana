"""Metadata-filtered semantic retrieval for curriculum-grounded tutoring and assessments."""

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.interfaces.llm_provider import LLMProvider, RetrievedContextChunk
from app.core.config import Settings
from app.knowledge.embeddings import cosine_similarity
from app.repositories.knowledge_repository import KnowledgeRepository


class KnowledgeRetriever:
    """Retrieves relevant chunks filtered by grade, subject, stream, and language."""

    def __init__(self, session: AsyncSession, provider: LLMProvider, settings: Settings) -> None:
        self.repo = KnowledgeRepository(session)
        self.provider = provider
        self.settings = settings

    async def retrieve(
        self,
        *,
        query: str,
        grade_id: uuid.UUID | None = None,
        subject_id: uuid.UUID | None = None,
        stream: str | None = None,
        language: str | None = None,
        top_k: int | None = None,
        min_similarity: float | None = None,
    ) -> list[RetrievedContextChunk]:
        limit = top_k if top_k is not None else self.settings.rag_top_k
        default_threshold = (
            self.settings.rag_gemini_min_similarity
            if self.provider.provider_mode == "gemini"
            else self.settings.rag_min_similarity
        )
        threshold = min_similarity if min_similarity is not None else default_threshold

        # Apply strict metadata filtering first (grade + subject + stream + language).
        # If no chunks exist in the exact requested language, fall back to any language
        # ONLY within the exact same grade/subject/stream so cross-subject pollution never occurs.
        candidates = await self.repo.list_chunks_filtered(
            grade_id=grade_id,
            subject_id=subject_id,
            stream=stream,
            language=language,
        )
        if not candidates and language is not None:
            candidates = await self.repo.list_chunks_filtered(
                grade_id=grade_id,
                subject_id=subject_id,
                stream=stream,
                language=None,
            )
        if not candidates:
            return []

        query_vectors = await self.provider.embed_texts([query])
        query_vec = query_vectors[0] if query_vectors else []
        if not query_vec:
            return []

        scored: list[tuple[float, RetrievedContextChunk]] = []
        for chunk in candidates:
            if not chunk.embedding_json or len(chunk.embedding_json) != len(query_vec):
                continue
            sim = cosine_similarity(query_vec, chunk.embedding_json)
            if sim < threshold:
                continue
            scored.append(
                (
                    sim,
                    RetrievedContextChunk(
                        chunk_id=str(chunk.id),
                        document_title=chunk.document.title,
                        source_filename=chunk.document.source_filename,
                        source_type=chunk.document.source_type,
                        section_title=chunk.section_title,
                        page_number=chunk.page_number,
                        language=chunk.language,
                        similarity=round(sim, 4),
                        content=chunk.content,
                    ),
                )
            )

        scored.sort(key=lambda pair: pair[0], reverse=True)
        return [item for _, item in scored[:limit]]
