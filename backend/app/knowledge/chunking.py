"""Paragraph- and word-aware overlapping chunker for curriculum RAG."""

from dataclasses import dataclass, field

from app.knowledge.document_parser import ParsedSegment


@dataclass(frozen=True, slots=True)
class ChunkDraft:
    content: str
    chunk_index: int
    page_number: int | None
    section_title: str | None
    token_count: int
    metadata: dict = field(default_factory=dict)


def chunk_segments(
    segments: list[ParsedSegment],
    *,
    chunk_size_words: int = 220,
    overlap_words: int = 40,
) -> list[ChunkDraft]:
    """Chunk parsed document segments with sliding word overlap while preserving page/section tags."""
    if chunk_size_words <= 0:
        raise ValueError("chunk_size_words must be positive.")
    safe_overlap = max(0, min(overlap_words, chunk_size_words - 1))
    step = chunk_size_words - safe_overlap

    drafts: list[ChunkDraft] = []
    chunk_index = 0

    for segment in segments:
        words = segment.text.split()
        if not words:
            continue

        if len(words) <= chunk_size_words:
            text = " ".join(words)
            drafts.append(
                ChunkDraft(
                    content=text,
                    chunk_index=chunk_index,
                    page_number=segment.page_number,
                    section_title=segment.section_title,
                    token_count=len(words),
                    metadata={
                        "page_number": segment.page_number,
                        "section_title": segment.section_title,
                    },
                )
            )
            chunk_index += 1
            continue

        start = 0
        while start < len(words):
            window = words[start : start + chunk_size_words]
            if not window:
                break
            text = " ".join(window)
            drafts.append(
                ChunkDraft(
                    content=text,
                    chunk_index=chunk_index,
                    page_number=segment.page_number,
                    section_title=segment.section_title,
                    token_count=len(window),
                    metadata={
                        "page_number": segment.page_number,
                        "section_title": segment.section_title,
                    },
                )
            )
            chunk_index += 1
            if start + chunk_size_words >= len(words):
                break
            start += step

    return drafts
