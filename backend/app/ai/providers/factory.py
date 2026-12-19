"""Central factory creating the configured LLMProvider instance."""

from functools import lru_cache

from app.ai.interfaces.llm_provider import LLMProvider
from app.ai.providers.gemini_provider import GeminiProvider
from app.ai.providers.mock_provider import MockLLMProvider
from app.core.config import Settings, get_settings


def create_llm_provider(settings: Settings) -> LLMProvider:
    if settings.ai_provider == "gemini":
        return GeminiProvider(settings)
    return MockLLMProvider()


@lru_cache
def _cached_provider(
    provider_name: str, api_key: str, tutor_model: str, mm_model: str, emb_model: str
) -> LLMProvider:
    settings = get_settings()
    return create_llm_provider(settings)


def get_llm_provider() -> LLMProvider:
    settings = get_settings()
    return _cached_provider(
        settings.ai_provider,
        settings.gemini_api_key,
        settings.gemini_tutor_model,
        settings.gemini_multimodal_model,
        settings.gemini_embedding_model,
    )
