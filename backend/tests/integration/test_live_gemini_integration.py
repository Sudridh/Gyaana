"""Optional live Google Gemini API integration test (skipped without credentials)."""

import os
import uuid

import pytest
from app.ai.interfaces.llm_provider import TutorPromptRequest
from app.ai.providers.gemini_provider import GeminiProvider
from app.core.config import Settings
from app.domain.students.context import StudentLearningContext

_RUN_LIVE = os.getenv("RUN_LIVE_GEMINI_TESTS") == "1"


@pytest.mark.skipif(
    not _RUN_LIVE,
    reason="Set RUN_LIVE_GEMINI_TESTS=1 and configure GEMINI_API_KEY (env or .env) to execute live Gemini checks.",
)
async def test_live_gemini_tutor_smoke() -> None:
    base_settings = Settings()
    if not base_settings.gemini_api_key:
        pytest.skip("GEMINI_API_KEY is not configured.")
    settings = base_settings.model_copy(update={"ai_provider": "gemini"})
    provider = GeminiProvider(settings)
    ctx = StudentLearningContext(
        student_id=uuid.uuid4(),
        display_name="Live Test Student",
        grade_number=11,
        grade_name="Grade 11",
        stream="science",
        preferred_language="en",
        learning_level="intermediate",
        subjects=["Physics"],
        active_subject="Physics",
    )
    result = await provider.generate_tutor_response(
        TutorPromptRequest(
            student_context=ctx,
            question="Briefly explain Newton's second law of motion.",
            mode="learn",
            language="en",
        )
    )
    assert result.provider_mode == "gemini"
    assert len(result.answer) > 30
