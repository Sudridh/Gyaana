"""Embedding helper functions and cosine similarity scoring."""

import math

from app.ai.interfaces.llm_provider import LLMProvider


def cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    """Compute cosine similarity between two equal-length float vectors."""
    if not vec_a or not vec_b or len(vec_a) != len(vec_b):
        return 0.0
    dot = sum(a * b for a, b in zip(vec_a, vec_b, strict=True))
    norm_a = math.sqrt(sum(a * a for a in vec_a))
    norm_b = math.sqrt(sum(b * b for b in vec_b))
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (norm_a * norm_b)


async def embed_in_batches(
    provider: LLMProvider, texts: list[str], *, batch_size: int = 32
) -> list[list[float]]:
    """Embed texts in bounded batches to respect API request limits."""
    vectors: list[list[float]] = []
    for idx in range(0, len(texts), batch_size):
        batch = texts[idx : idx + batch_size]
        batch_vectors = await provider.embed_texts(batch)
        vectors.extend(batch_vectors)
    return vectors
