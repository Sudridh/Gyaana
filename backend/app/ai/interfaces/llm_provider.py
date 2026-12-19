"""Centralized LLM provider interface separating AI vendors from business logic."""

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Literal

from app.domain.students.context import StudentLearningContext

ProviderMode = Literal["gemini", "mock"]


@dataclass(frozen=True, slots=True)
class RetrievedContextChunk:
    """Curriculum knowledge chunk supplied to prompts as untrusted reference text."""

    chunk_id: str
    document_title: str
    source_filename: str
    source_type: str
    section_title: str | None
    page_number: int | None
    language: str
    similarity: float
    content: str


@dataclass(frozen=True, slots=True)
class ChatTurn:
    role: Literal["user", "assistant"]
    content: str


@dataclass(frozen=True, slots=True)
class TutorPromptRequest:
    student_context: StudentLearningContext
    question: str
    mode: str
    language: str
    history: list[ChatTurn] = field(default_factory=list)
    retrieved_chunks: list[RetrievedContextChunk] = field(default_factory=list)


@dataclass(frozen=True, slots=True)
class TutorGenerationResult:
    answer: str
    detected_concepts: list[str] = field(default_factory=list)
    guiding_question: str | None = None
    hints: list[str] = field(default_factory=list)
    possible_misunderstanding: str | None = None
    common_mistakes: list[str] = field(default_factory=list)
    visual_query: str | None = None
    model_name: str = ""
    provider_mode: ProviderMode = "mock"


@dataclass(frozen=True, slots=True)
class ImageAnalysisResult:
    is_readable: bool
    clarity_issue: str | None = None
    extracted_question: str | None = None
    detected_subject: str | None = None
    detected_concepts: list[str] = field(default_factory=list)
    provider_mode: ProviderMode = "mock"


@dataclass(frozen=True, slots=True)
class WorkCheckStepMarkDTO:
    step_label: str
    awarded: float
    max_marks: float
    status: str
    comment: str


@dataclass(frozen=True, slots=True)
class WorkCheckResult:
    is_readable: bool
    clarity_issue: str | None = None
    extracted_question: str | None = None
    student_attempt_summary: str | None = None
    detected_subject: str | None = None
    detected_concepts: list[str] = field(default_factory=list)
    verdict: str = "needs_more_work"
    score_awarded: float = 0.0
    max_marks: float = 4.0
    first_error_line: str | None = None
    error_type: str | None = None
    step_marks: list[WorkCheckStepMarkDTO] = field(default_factory=list)
    what_you_did_right: list[str] = field(default_factory=list)
    answer: str = ""
    guiding_question: str | None = None
    hints: list[str] = field(default_factory=list)
    common_mistakes: list[str] = field(default_factory=list)
    provider_mode: ProviderMode = "mock"


@dataclass(frozen=True, slots=True)
class QuestionGenerationRequest:
    grade_number: int
    grade_name: str
    stream: str
    subject_name: str
    chapter_title: str | None
    topic_title: str | None
    learning_objective: str | None
    difficulty: str
    question_types: list[str]
    question_count: int
    language: str
    retrieved_chunks: list[RetrievedContextChunk] = field(default_factory=list)
    exam_mode: str = "practice"
    pyq_pattern_focus: str = "mixed"
    section_slots: list[dict] = field(default_factory=list)


@dataclass(frozen=True, slots=True)
class GeneratedOptionDTO:
    label: str
    text: str


@dataclass(frozen=True, slots=True)
class GeneratedQuestionDTO:
    question_type: str
    difficulty: str
    prompt: str
    topic_name: str
    expected_answer: str
    explanation: str
    options: list[GeneratedOptionDTO] = field(default_factory=list)
    given_values: dict | None = None
    expected_unit: str | None = None
    marking_rubric: list[dict] | None = None
    max_points: float = 1.0
    misconception_tag: str | None = None
    section_group: str | None = None
    pyq_pattern_tag: str | None = None


@dataclass(frozen=True, slots=True)
class DescriptiveEvaluationRequest:
    question_prompt: str
    expected_answer: str
    student_answer: str
    marking_rubric: list[dict]
    max_points: float
    language: str


@dataclass(frozen=True, slots=True)
class DescriptiveEvaluationResult:
    score_awarded: float
    feedback: str
    rubric_breakdown: list[dict] = field(default_factory=list)
    provider_mode: ProviderMode = "mock"


class LLMProvider(ABC):
    """Contract implemented by GeminiProvider and MockLLMProvider."""

    @property
    @abstractmethod
    def provider_mode(self) -> ProviderMode:
        """Return 'gemini' or 'mock' so responses are always transparently labelled."""

    @property
    @abstractmethod
    def embedding_model_name(self) -> str:
        """Return the active embedding model identifier."""

    @abstractmethod
    async def generate_tutor_response(self, request: TutorPromptRequest) -> TutorGenerationResult:
        """Generate a personalized Learn Mode or Solve Mode tutoring response."""

    @abstractmethod
    async def analyze_academic_image(
        self,
        *,
        image_bytes: bytes,
        mime_type: str,
        user_note: str | None,
        student_context: StudentLearningContext,
    ) -> ImageAnalysisResult:
        """Interpret an uploaded question image without hallucinating unreadable text."""

    @abstractmethod
    async def grade_handwritten_work(
        self,
        *,
        image_bytes: bytes,
        mime_type: str,
        user_note: str | None,
        mode: str,
        language: str,
        max_marks: float,
        student_context: StudentLearningContext,
    ) -> WorkCheckResult:
        """Grade a student's handwritten solution attempt with NEB partial step-marking."""

    @abstractmethod
    async def generate_questions(
        self, request: QuestionGenerationRequest
    ) -> list[GeneratedQuestionDTO]:
        """Generate structured curriculum-aware assessment questions."""

    @abstractmethod
    async def evaluate_descriptive_answer(
        self, request: DescriptiveEvaluationRequest
    ) -> DescriptiveEvaluationResult:
        """Evaluate a descriptive student answer against an explicit marking rubric."""

    @abstractmethod
    async def embed_texts(self, texts: list[str]) -> list[list[float]]:
        """Compute embedding vectors for document chunks or retrieval queries."""
