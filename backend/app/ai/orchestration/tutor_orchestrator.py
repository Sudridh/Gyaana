"""Tutor orchestrator combining student context, memory window, RAG, and LLM calls."""

import uuid
from dataclasses import dataclass, field

from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.interfaces.llm_provider import (
    ChatTurn,
    ImageAnalysisResult,
    LLMProvider,
    RetrievedContextChunk,
    TutorGenerationResult,
    TutorPromptRequest,
    WorkCheckResult,
)
from app.core.config import Settings
from app.domain.students.context import StudentLearningContext
from app.knowledge.retrieval import KnowledgeRetriever


@dataclass(frozen=True, slots=True)
class OrchestratedTutorOutput:
    generation: TutorGenerationResult
    retrieved_chunks: list[RetrievedContextChunk] = field(default_factory=list)
    curriculum_grounded: bool = False
    grounding_note: str = ""


class TutorOrchestrator:
    """Deterministic service orchestrating retrieval and tutoring generation."""

    def __init__(self, session: AsyncSession, provider: LLMProvider, settings: Settings) -> None:
        self.provider = provider
        self.retriever = KnowledgeRetriever(session, provider, settings)

    async def run_tutor_turn(
        self,
        *,
        student_context: StudentLearningContext,
        question: str,
        mode: str,
        language: str,
        history: list[ChatTurn],
        grade_id: uuid.UUID,
        subject_id: uuid.UUID | None,
        stream: str,
    ) -> OrchestratedTutorOutput:
        chunks = await self.retriever.retrieve(
            query=question,
            grade_id=grade_id,
            subject_id=subject_id,
            stream=stream,
            language=language,
        )
        grounded = bool(chunks)
        grounding_note = (
            f"Grounded in {len(chunks)} retrieved reference chunk(s) matching Grade {student_context.grade_number}"
            + (f" {student_context.active_subject}." if student_context.active_subject else ".")
            if grounded
            else "No matching curriculum reference chunks were found; response uses general AI knowledge without textbook citations."
        )

        prompt_req = TutorPromptRequest(
            student_context=student_context,
            question=question,
            mode=mode,
            language=language,
            history=history,
            retrieved_chunks=chunks,
        )
        generation = await self.provider.generate_tutor_response(prompt_req)
        return OrchestratedTutorOutput(
            generation=generation,
            retrieved_chunks=chunks,
            curriculum_grounded=grounded,
            grounding_note=grounding_note,
        )

    async def analyze_image(
        self,
        *,
        image_bytes: bytes,
        mime_type: str,
        user_note: str | None,
        student_context: StudentLearningContext,
    ) -> ImageAnalysisResult:
        return await self.provider.analyze_academic_image(
            image_bytes=image_bytes,
            mime_type=mime_type,
            user_note=user_note,
            student_context=student_context,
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
        student_context: StudentLearningContext,
    ) -> WorkCheckResult:
        return await self.provider.grade_handwritten_work(
            image_bytes=image_bytes,
            mime_type=mime_type,
            user_note=user_note,
            mode=mode,
            language=language,
            max_marks=max_marks,
            student_context=student_context,
        )
