"""Unit tests for RAG chunking overlap, metadata filtering, and honest empty retrieval."""

from app.ai.providers.mock_provider import MockLLMProvider
from app.core.config import Settings
from app.knowledge.chunking import chunk_segments
from app.knowledge.document_parser import ParsedSegment
from app.knowledge.retrieval import KnowledgeRetriever


def test_chunk_segments_preserves_overlap_and_page_numbers() -> None:
    words = " ".join(f"word{i}" for i in range(120))
    segments = [ParsedSegment(text=words, page_number=3, section_title="Kinematics")]
    chunks = chunk_segments(segments, chunk_size_words=50, overlap_words=10)
    assert len(chunks) == 3
    assert all(c.page_number == 3 for c in chunks)
    assert all(c.section_title == "Kinematics" for c in chunks)
    assert "word40" in chunks[0].content and "word40" in chunks[1].content


async def test_retriever_filters_by_subject_and_honestly_returns_empty(
    seeded_session, curriculum_refs, test_settings: Settings
) -> None:
    provider = MockLLMProvider()
    retriever = KnowledgeRetriever(seeded_session, provider, test_settings)

    phy_hits = await retriever.retrieve(
        query="Newton second law momentum acceleration F = ma",
        grade_id=curriculum_refs["grade_11"].id,
        subject_id=curriculum_refs["physics"].id,
        stream="science",
        language="en",
    )
    assert len(phy_hits) >= 1
    assert "Physics" in phy_hits[0].document_title

    # Searching Physics content while strictly filtering to Math should NOT return Physics docs.
    math_hits = await retriever.retrieve(
        query="Newton second law momentum",
        grade_id=curriculum_refs["grade_11"].id,
        subject_id=curriculum_refs["math"].id,
        stream="science",
        language="en",
        min_similarity=0.35,
    )
    assert all("Physics" not in hit.document_title for hit in math_hits)

    # Unrelated query with high similarity threshold returns [] rather than hallucinated citations.
    empty_hits = await retriever.retrieve(
        query="medieval european feudalism castle architecture",
        grade_id=curriculum_refs["grade_11"].id,
        subject_id=curriculum_refs["physics"].id,
        stream="science",
        language="en",
        min_similarity=0.45,
    )
    assert empty_hits == []
