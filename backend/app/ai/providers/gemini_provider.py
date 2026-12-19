"""Google Gemini API provider using google-genai async client with retries and strict validation."""

import asyncio
import json
import re
from typing import Any

from google import genai
from google.genai import types
from google.genai.errors import APIError
from pydantic import BaseModel, Field
from tenacity import retry, retry_if_exception, stop_after_attempt, wait_exponential

from app.ai.interfaces.llm_provider import (
    DescriptiveEvaluationRequest,
    DescriptiveEvaluationResult,
    GeneratedOptionDTO,
    GeneratedQuestionDTO,
    ImageAnalysisResult,
    LLMProvider,
    ProviderMode,
    QuestionGenerationRequest,
    TutorGenerationResult,
    TutorPromptRequest,
    WorkCheckResult,
    WorkCheckStepMarkDTO,
)
from app.ai.prompts.assessment_prompts import build_assessment_generation_prompt
from app.ai.prompts.evaluation_prompts import build_descriptive_evaluation_prompt
from app.ai.prompts.tutor_prompts import (
    build_image_analysis_prompt,
    build_tutor_system_prompt,
    build_tutor_user_prompt,
    build_work_check_prompt,
)
from app.core.config import Settings
from app.core.exceptions import AIProviderError, AIProviderUnavailableError
from app.core.logging import get_logger

logger = get_logger(__name__)

_TRANSIENT_STATUS_CODES = {429, 500, 502, 503, 504}
_FENCE_RE = re.compile(r"^```(?:json)?\s*(.*?)\s*```$", re.DOTALL | re.IGNORECASE)
_BAD_ESCAPE_RE = re.compile(r'(?<!\\)\\(?!["\\/bfnrtu])')
_LATEX_CTRL_REPAIRS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\t(ext\{|heta\b|imes\b|an\b|au\b|o\b)"), r"\\t\1"),
    (re.compile(r"\f(rac\{)"), r"\\f\1"),
    (re.compile(r"\x08(eta\b|egin\{|ar\{|inom\{)"), r"\\b\1"),
    (re.compile(r"\r(ight\b|ho\b|angle\b)"), r"\\r\1"),
]
_LITERAL_NEWLINE_RE = re.compile(
    r"\\n(?!(?:eq|e\b|u\b|abla|ot|eg|ewline|oindent|ormalsize|atural|less|gtr|leq|geq|sim|mid|parallel|exists|i\b|olimits|onumber|otag))"
)
_BROKEN_DISPLAY_CLOSE_RE = re.compile(r"(\$\$[^\n$]+?)\$-")


class _TutorJsonSchema(BaseModel):
    answer: str
    detected_concepts: list[str] = Field(default_factory=list)
    guiding_question: str | None = None
    hints: list[str] = Field(default_factory=list)
    possible_misunderstanding: str | None = None
    common_mistakes: list[str] = Field(default_factory=list)
    visual_query: str | None = None


class _ImageAnalysisJsonSchema(BaseModel):
    is_readable: bool
    clarity_issue: str | None = None
    extracted_question: str | None = None
    detected_subject: str | None = None
    detected_concepts: list[str] = Field(default_factory=list)


class _StepMarkJsonSchema(BaseModel):
    step_label: str
    awarded: float
    max_marks: float
    status: str
    comment: str


class _WorkCheckJsonSchema(BaseModel):
    is_readable: bool
    clarity_issue: str | None = None
    extracted_question: str | None = None
    student_attempt_summary: str | None = None
    detected_subject: str | None = None
    detected_concepts: list[str] = Field(default_factory=list)
    verdict: str = "needs_more_work"
    score_awarded: float = 0.0
    max_marks: float = 4.0
    first_error_line: str | None = None
    error_type: str | None = None
    step_marks: list[_StepMarkJsonSchema] = Field(default_factory=list)
    what_you_did_right: list[str] = Field(default_factory=list)
    answer: str = ""
    guiding_question: str | None = None
    hints: list[str] = Field(default_factory=list)
    common_mistakes: list[str] = Field(default_factory=list)


class _RubricBreakdownSchema(BaseModel):
    criterion: str
    awarded: float
    max_points: float
    comment: str


class _EvaluationJsonSchema(BaseModel):
    score_awarded: float
    feedback: str
    rubric_breakdown: list[_RubricBreakdownSchema] = Field(default_factory=list)


def repair_latex_control_chars(text: str) -> str:
    """Restore accidental JSON escape collisions and literal \\n sequences in AI text."""
    repaired = text
    for pattern, replacement in _LATEX_CTRL_REPAIRS:
        repaired = pattern.sub(replacement, repaired)
    repaired = _LITERAL_NEWLINE_RE.sub("\n", repaired)
    repaired = _BROKEN_DISPLAY_CLOSE_RE.sub(r"\1$$", repaired)
    return repaired


def _repair_nested_strings(value: Any) -> Any:
    if isinstance(value, str):
        return repair_latex_control_chars(value)
    if isinstance(value, list):
        return [_repair_nested_strings(item) for item in value]
    if isinstance(value, dict):
        return {k: _repair_nested_strings(v) for k, v in value.items()}
    return value


def _is_retryable_error(exc: BaseException) -> bool:
    if isinstance(exc, (TimeoutError, ConnectionError)):
        return True
    if isinstance(exc, APIError):
        code = getattr(exc, "code", None)
        return code in _TRANSIENT_STATUS_CODES
    return False


def parse_json_payload(raw_text: str | None) -> dict[str, Any]:
    """Extract and validate a JSON object, recovering from unescaped LaTeX backslashes."""
    if not raw_text or not raw_text.strip():
        raise AIProviderError("AI provider returned an empty response.")

    cleaned = raw_text.strip()
    fence_match = _FENCE_RE.match(cleaned)
    if fence_match:
        cleaned = fence_match.group(1).strip()

    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError as exc:
        # Recover when an LLM emits raw LaTeX backslashes inside JSON strings (e.g. \Delta, \cdot).
        sanitized = _BAD_ESCAPE_RE.sub(r"\\\\", cleaned)
        try:
            parsed = json.loads(sanitized)
            logger.warning("Recovered malformed JSON escape sequence from AI output (%s).", exc.msg)
        except json.JSONDecodeError as exc2:
            raise AIProviderError(
                "AI provider returned malformed JSON output.",
                details={"reason": exc2.msg},
            ) from exc2

    if not isinstance(parsed, dict):
        raise AIProviderError("AI provider JSON output must be an object.")
    return _repair_nested_strings(parsed)


class GeminiProvider(LLMProvider):
    """Production LLM provider backed by Google Gemini."""

    def __init__(self, settings: Settings) -> None:
        if not settings.gemini_api_key:
            raise AIProviderUnavailableError(
                "GEMINI_API_KEY is not configured. Set GEMINI_API_KEY or switch AI_PROVIDER=mock."
            )
        self._settings = settings
        self._client = genai.Client(api_key=settings.gemini_api_key)

    @property
    def provider_mode(self) -> ProviderMode:
        return "gemini"

    @property
    def embedding_model_name(self) -> str:
        return self._settings.gemini_embedding_model

    async def _generate_json(
        self,
        *,
        model: str,
        contents: Any,
        system_instruction: str | None = None,
        temperature: float = 0.3,
        response_schema: type[BaseModel] | None = None,
    ) -> dict[str, Any]:
        config_kwargs: dict[str, Any] = {
            "system_instruction": system_instruction,
            "response_mime_type": "application/json",
            "temperature": temperature,
        }
        if response_schema is not None:
            config_kwargs["response_schema"] = response_schema
        config = types.GenerateContentConfig(**config_kwargs)

        @retry(
            stop=stop_after_attempt(self._settings.ai_max_retries + 1),
            wait=wait_exponential(multiplier=0.5, min=0.5, max=4.0),
            retry=retry_if_exception(_is_retryable_error),
            reraise=True,
        )
        async def _call() -> Any:
            return await asyncio.wait_for(
                self._client.aio.models.generate_content(
                    model=model,
                    contents=contents,
                    config=config,
                ),
                timeout=self._settings.ai_timeout_seconds,
            )

        try:
            response = await _call()
        except TimeoutError as exc:
            logger.warning("Gemini request timed out on model=%s", model)
            raise AIProviderUnavailableError(
                "The AI tutoring service timed out. Please try again."
            ) from exc
        except APIError as exc:
            logger.warning(
                "Gemini API error status=%s on model=%s", getattr(exc, "code", None), model
            )
            raise AIProviderUnavailableError(
                "The AI service is temporarily unavailable. Please try again shortly."
            ) from exc

        return parse_json_payload(getattr(response, "text", None))

    async def generate_tutor_response(self, request: TutorPromptRequest) -> TutorGenerationResult:
        system_prompt = build_tutor_system_prompt(request)
        user_prompt = build_tutor_user_prompt(request)
        data = await self._generate_json(
            model=self._settings.gemini_tutor_model,
            contents=user_prompt,
            system_instruction=system_prompt,
            temperature=0.35,
            response_schema=_TutorJsonSchema,
        )
        answer = data.get("answer")
        if not isinstance(answer, str) or not answer.strip():
            raise AIProviderError("AI tutor response is missing a valid 'answer' field.")

        return TutorGenerationResult(
            answer=answer.strip(),
            detected_concepts=[
                str(c) for c in data.get("detected_concepts", []) if isinstance(c, str)
            ],
            guiding_question=(
                str(data["guiding_question"]).strip()
                if isinstance(data.get("guiding_question"), str)
                and data["guiding_question"].strip()
                else None
            ),
            hints=[str(h) for h in data.get("hints", []) if isinstance(h, str)],
            possible_misunderstanding=(
                str(data["possible_misunderstanding"]).strip()
                if isinstance(data.get("possible_misunderstanding"), str)
                and data["possible_misunderstanding"].strip()
                else None
            ),
            common_mistakes=[
                str(m) for m in data.get("common_mistakes", []) if isinstance(m, str)
            ],
            visual_query=(
                str(data["visual_query"]).strip()
                if isinstance(data.get("visual_query"), str) and data["visual_query"].strip()
                else None
            ),
            model_name=self._settings.gemini_tutor_model,
            provider_mode="gemini",
        )

    async def analyze_academic_image(
        self,
        *,
        image_bytes: bytes,
        mime_type: str,
        user_note: str | None,
        student_context,
    ) -> ImageAnalysisResult:
        prompt = build_image_analysis_prompt(user_note=user_note, student_context=student_context)
        contents = [
            types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
            prompt,
        ]
        data = await self._generate_json(
            model=self._settings.gemini_multimodal_model,
            contents=contents,
            temperature=0.1,
            response_schema=_ImageAnalysisJsonSchema,
        )
        if not isinstance(data.get("is_readable"), bool):
            raise AIProviderError("AI image analysis response is missing boolean 'is_readable'.")

        return ImageAnalysisResult(
            is_readable=data["is_readable"],
            clarity_issue=(
                str(data["clarity_issue"]).strip()
                if isinstance(data.get("clarity_issue"), str) and data["clarity_issue"].strip()
                else None
            ),
            extracted_question=(
                str(data["extracted_question"]).strip()
                if isinstance(data.get("extracted_question"), str)
                and data["extracted_question"].strip()
                else None
            ),
            detected_subject=(
                str(data["detected_subject"]).strip()
                if isinstance(data.get("detected_subject"), str)
                and data["detected_subject"].strip()
                else None
            ),
            detected_concepts=[
                str(c) for c in data.get("detected_concepts", []) if isinstance(c, str)
            ],
            provider_mode="gemini",
        )

    async def grade_handwritten_work(
        self,
        *,
        image_bytes: bytes,
        mime_type: str,
        user_note: str | None,
        mode: str,
        language: str,
        max_marks: float,
        student_context,
    ) -> WorkCheckResult:
        prompt = build_work_check_prompt(
            user_note=user_note,
            mode=mode,
            language=language,
            max_marks=max_marks,
            student_context=student_context,
        )
        contents = [
            types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
            prompt,
        ]
        data = await self._generate_json(
            model=self._settings.gemini_multimodal_model,
            contents=contents,
            temperature=0.15,
            response_schema=_WorkCheckJsonSchema,
        )
        if not isinstance(data.get("is_readable"), bool):
            raise AIProviderError("AI work-check response is missing boolean 'is_readable'.")

        raw_steps = data.get("step_marks") or []
        step_marks: list[WorkCheckStepMarkDTO] = []
        for s in raw_steps:
            if not isinstance(s, dict):
                continue
            try:
                awarded_val = float(s.get("awarded", 0.0))
                max_val = float(s.get("max_marks", 1.0))
            except (TypeError, ValueError):
                continue
            step_marks.append(
                WorkCheckStepMarkDTO(
                    step_label=str(s.get("step_label", "Working")).strip() or "Working",
                    awarded=awarded_val,
                    max_marks=max_val,
                    status=str(s.get("status", "partial")).strip().lower(),
                    comment=str(s.get("comment", "")).strip(),
                )
            )

        try:
            score_val = float(data.get("score_awarded", 0.0))
        except (TypeError, ValueError):
            score_val = 0.0

        def _opt_str(key: str) -> str | None:
            val = data.get(key)
            return val.strip() if isinstance(val, str) and val.strip() else None

        return WorkCheckResult(
            is_readable=data["is_readable"],
            clarity_issue=_opt_str("clarity_issue"),
            extracted_question=_opt_str("extracted_question"),
            student_attempt_summary=_opt_str("student_attempt_summary"),
            detected_subject=_opt_str("detected_subject"),
            detected_concepts=[
                str(c) for c in data.get("detected_concepts", []) if isinstance(c, str)
            ],
            verdict=_opt_str("verdict") or "needs_more_work",
            score_awarded=score_val,
            max_marks=max_marks,
            first_error_line=_opt_str("first_error_line"),
            error_type=_opt_str("error_type"),
            step_marks=step_marks,
            what_you_did_right=[
                str(item).strip()
                for item in data.get("what_you_did_right", [])
                if isinstance(item, str) and item.strip()
            ],
            answer=_opt_str("answer") or "",
            guiding_question=_opt_str("guiding_question"),
            hints=[str(h) for h in data.get("hints", []) if isinstance(h, str) and h.strip()],
            common_mistakes=[
                str(m) for m in data.get("common_mistakes", []) if isinstance(m, str) and m.strip()
            ],
            provider_mode="gemini",
        )

    async def generate_questions(
        self, request: QuestionGenerationRequest
    ) -> list[GeneratedQuestionDTO]:
        prompt = build_assessment_generation_prompt(request)
        data = await self._generate_json(
            model=self._settings.gemini_tutor_model,
            contents=prompt,
            temperature=0.4,
        )
        raw_questions = data.get("questions")
        if not isinstance(raw_questions, list) or not raw_questions:
            raise AIProviderError("AI assessment response is missing a non-empty 'questions' list.")

        results: list[GeneratedQuestionDTO] = []
        for item in raw_questions:
            if not isinstance(item, dict):
                raise AIProviderError("Malformed question entry in AI assessment response.")
            options_raw = item.get("options") or []
            options = [
                GeneratedOptionDTO(
                    label=str(o.get("label", "")).strip().upper(),
                    text=str(o.get("text", "")).strip(),
                )
                for o in options_raw
                if isinstance(o, dict)
            ]
            results.append(
                GeneratedQuestionDTO(
                    question_type=str(item.get("question_type", "mcq")).strip().lower(),
                    difficulty=str(item.get("difficulty", request.difficulty)).strip().lower(),
                    prompt=str(item.get("prompt", "")).strip(),
                    topic_name=str(
                        item.get("topic_name") or request.topic_title or "General"
                    ).strip(),
                    expected_answer=str(item.get("expected_answer", "")).strip(),
                    explanation=str(item.get("explanation", "")).strip(),
                    options=options,
                    given_values=item.get("given_values")
                    if isinstance(item.get("given_values"), dict)
                    else None,
                    expected_unit=(
                        str(item["expected_unit"]).strip()
                        if isinstance(item.get("expected_unit"), str)
                        and item["expected_unit"].strip()
                        else None
                    ),
                    marking_rubric=item.get("marking_rubric")
                    if isinstance(item.get("marking_rubric"), list)
                    else None,
                    max_points=float(item.get("max_points", 1.0)),
                    misconception_tag=(
                        str(item["misconception_tag"]).strip()
                        if isinstance(item.get("misconception_tag"), str)
                        and item["misconception_tag"].strip()
                        else None
                    ),
                    section_group=(
                        str(item["section_group"]).strip()
                        if isinstance(item.get("section_group"), str)
                        and item["section_group"].strip()
                        else None
                    ),
                    pyq_pattern_tag=(
                        str(item["pyq_pattern_tag"]).strip()
                        if isinstance(item.get("pyq_pattern_tag"), str)
                        and item["pyq_pattern_tag"].strip()
                        else None
                    ),
                )
            )
        return results

    async def evaluate_descriptive_answer(
        self, request: DescriptiveEvaluationRequest
    ) -> DescriptiveEvaluationResult:
        prompt = build_descriptive_evaluation_prompt(request)
        data = await self._generate_json(
            model=self._settings.gemini_tutor_model,
            contents=prompt,
            temperature=0.1,
            response_schema=_EvaluationJsonSchema,
        )
        raw_score = data.get("score_awarded")
        if not isinstance(raw_score, (int, float)):
            raise AIProviderError("AI evaluation response is missing numeric 'score_awarded'.")
        feedback = data.get("feedback")
        if not isinstance(feedback, str) or not feedback.strip():
            raise AIProviderError("AI evaluation response is missing 'feedback'.")

        return DescriptiveEvaluationResult(
            score_awarded=float(raw_score),
            feedback=feedback.strip(),
            rubric_breakdown=[
                entry for entry in data.get("rubric_breakdown", []) if isinstance(entry, dict)
            ],
            provider_mode="gemini",
        )

    async def embed_texts(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []

        @retry(
            stop=stop_after_attempt(self._settings.ai_max_retries + 1),
            wait=wait_exponential(multiplier=0.5, min=0.5, max=4.0),
            retry=retry_if_exception(_is_retryable_error),
            reraise=True,
        )
        async def _call_embed() -> Any:
            return await asyncio.wait_for(
                self._client.aio.models.embed_content(
                    model=self._settings.gemini_embedding_model,
                    contents=texts,
                ),
                timeout=self._settings.ai_timeout_seconds,
            )

        try:
            response = await _call_embed()
        except (TimeoutError, APIError) as exc:
            logger.warning("Gemini embedding error: %s", type(exc).__name__)
            raise AIProviderUnavailableError(
                "The embedding service is temporarily unavailable."
            ) from exc

        embeddings = getattr(response, "embeddings", None)
        if not embeddings or len(embeddings) != len(texts):
            raise AIProviderError("Embedding provider returned an unexpected number of vectors.")
        return [list(emb.values) for emb in embeddings]
