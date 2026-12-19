"""Tutoring service managing conversation persistence, context injection, and multimodal solving."""

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.interfaces.llm_provider import LLMProvider, RetrievedContextChunk, WorkCheckResult
from app.ai.orchestration.tutor_orchestrator import TutorOrchestrator
from app.core.config import Settings
from app.core.exceptions import ForbiddenError, NotFoundError, ValidationError
from app.db.models.analytics import TopicPerformance
from app.db.models.curriculum import Topic
from app.db.models.student import Student
from app.domain.curriculum.config import MasteryStatus
from app.domain.tutoring.image_processor import validate_and_preprocess_image
from app.domain.tutoring.memory import select_conversation_window
from app.repositories.conversation_repository import ConversationRepository
from app.repositories.curriculum_repository import CurriculumRepository
from app.schemas.tutor import (
    CitationResponse,
    ConversationDetailResponse,
    ConversationSummaryResponse,
    MessageResponse,
    StepMarkResponse,
    TutorChatRequest,
    TutorChatResponse,
    TutorImageResponse,
    VisualReferenceResponse,
    WebSourceResponse,
    WorkCheckResponse,
)
from app.services.student_service import StudentService
from app.services.visual_reference_service import fetch_visuals_and_web_sources


def _round_half(val: float) -> float:
    return round(val * 2.0) / 2.0


def _normalize_work_check(raw: WorkCheckResult, requested_max_marks: float) -> WorkCheckResponse:
    """Deterministically normalize AI-proposed step marks so totals match requested max_marks."""
    target_total = max(0.5, float(requested_max_marks))
    normalized_steps: list[StepMarkResponse] = []

    if raw.step_marks:
        raw_max_sum = sum(max(0.5, float(s.max_marks)) for s in raw.step_marks)
        scale = target_total / raw_max_sum if raw_max_sum > 0 else 1.0
        running_max = 0.0

        for idx, step in enumerate(raw.step_marks):
            base_max = max(0.5, float(step.max_marks))
            if idx == len(raw.step_marks) - 1:
                step_max = max(0.5, _round_half(target_total - running_max))
            else:
                step_max = max(0.5, _round_half(base_max * scale))
                running_max += step_max

            scaled_awarded = float(step.awarded) * (step_max / base_max)
            awarded = max(0.0, min(step_max, _round_half(scaled_awarded)))
            if awarded >= step_max:
                status = "full"
            elif awarded > 0:
                status = "partial"
            else:
                status = "zero"

            normalized_steps.append(
                StepMarkResponse(
                    step_label=step.step_label.strip() or f"Step {idx + 1}",
                    awarded=awarded,
                    max_marks=step_max,
                    status=status,
                    comment=step.comment.strip(),
                )
            )
        final_max_total = _round_half(sum(s.max_marks for s in normalized_steps))
        total_awarded = max(
            0.0, min(final_max_total, _round_half(sum(s.awarded for s in normalized_steps)))
        )
    else:
        final_max_total = target_total
        total_awarded = max(0.0, min(final_max_total, _round_half(float(raw.score_awarded))))

    ratio = total_awarded / final_max_total if final_max_total > 0 else 0.0
    if ratio >= 0.95:
        verdict = "correct"
    elif ratio >= 0.35:
        verdict = "partially_correct"
    elif normalized_steps:
        verdict = "incorrect"
    else:
        verdict = "needs_more_work"

    return WorkCheckResponse(
        student_attempt_summary=raw.student_attempt_summary,
        verdict=verdict,
        score_awarded=total_awarded,
        max_marks=final_max_total,
        first_error_line=None if verdict == "correct" else raw.first_error_line,
        error_type=None if verdict == "correct" else raw.error_type,
        step_marks=normalized_steps,
        what_you_did_right=raw.what_you_did_right,
    )


def _chunks_to_citations(chunks: list[RetrievedContextChunk]) -> list[CitationResponse]:
    return [
        CitationResponse(
            chunk_id=c.chunk_id,
            document_title=c.document_title,
            source_filename=c.source_filename,
            source_type=c.source_type,
            section_title=c.section_title,
            page_number=c.page_number,
            language=c.language,
            similarity=c.similarity,
        )
        for c in chunks
    ]


class TutoringService:
    def __init__(self, session: AsyncSession, provider: LLMProvider, settings: Settings) -> None:
        self.session = session
        self.provider = provider
        self.settings = settings
        self.conversations = ConversationRepository(session)
        self.curriculum = CurriculumRepository(session)
        self.orchestrator = TutorOrchestrator(session, provider, settings)

    async def _get_weak_topic_titles(self, student_id: uuid.UUID) -> list[str]:
        stmt = (
            select(Topic.title)
            .join(TopicPerformance, TopicPerformance.topic_id == Topic.id)
            .where(
                TopicPerformance.student_id == student_id,
                TopicPerformance.mastery_status == MasteryStatus.WEAK.value,
            )
            .order_by(TopicPerformance.accuracy_percentage.asc())
            .limit(5)
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def _resolve_subject_and_topic(
        self, subject_id: uuid.UUID | None, topic_id: uuid.UUID | None
    ) -> tuple[str | None, str | None, str | None]:
        subject_name: str | None = None
        chapter_title: str | None = None
        topic_title: str | None = None
        if subject_id is not None:
            subject = await self.curriculum.get_subject_by_id(subject_id)
            if subject is None:
                raise NotFoundError("Selected subject not found.")
            subject_name = subject.name
        if topic_id is not None:
            topic = await self.curriculum.get_topic_by_id(topic_id)
            if topic is None:
                raise NotFoundError("Selected topic not found.")
            topic_title = topic.title
            if topic.chapter is not None:
                chapter_title = topic.chapter.title
                if subject_name is None:
                    subj = await self.curriculum.get_subject_by_id(topic.chapter.subject_id)
                    if subj is not None:
                        subject_name = subj.name
        return subject_name, chapter_title, topic_title

    async def _get_or_create_conversation(
        self,
        *,
        student: Student,
        conversation_id: uuid.UUID | None,
        title_seed: str,
        mode: str,
        language: str,
        subject_id: uuid.UUID | None,
        topic_id: uuid.UUID | None,
    ):
        if conversation_id is None:
            return await self.conversations.create_conversation(
                student_id=student.id,
                title=title_seed[:80].strip() or "Tutoring Session",
                mode=mode,
                language=language,
                subject_id=subject_id,
                topic_id=topic_id,
            )
        conversation = await self.conversations.get_conversation(
            conversation_id, include_messages=False
        )
        if conversation is None:
            raise NotFoundError("Conversation not found.")
        if conversation.student_id != student.id:
            raise ForbiddenError("You do not have access to this conversation.")
        conversation.mode = mode
        conversation.language = language
        if subject_id is not None:
            conversation.subject_id = subject_id
        if topic_id is not None:
            conversation.topic_id = topic_id
        return conversation

    async def chat(self, student: Student, payload: TutorChatRequest) -> TutorChatResponse:
        language = payload.language.value if payload.language else student.preferred_language
        mode = payload.mode.value

        conversation = await self._get_or_create_conversation(
            student=student,
            conversation_id=payload.conversation_id,
            title_seed=payload.message,
            mode=mode,
            language=language,
            subject_id=payload.subject_id,
            topic_id=payload.topic_id,
        )
        active_subject_id = payload.subject_id or conversation.subject_id
        active_topic_id = payload.topic_id or conversation.topic_id

        subject_name, chapter_title, topic_title = await self._resolve_subject_and_topic(
            active_subject_id, active_topic_id
        )
        weak_topics = await self._get_weak_topic_titles(student.id)
        student_context = StudentService.build_learning_context(
            student,
            weak_topics=weak_topics,
            active_subject=subject_name,
            active_chapter=chapter_title,
            active_topic=topic_title,
        )

        if payload.use_history:
            recent_messages = await self.conversations.list_recent_messages(
                conversation.id, limit=self.settings.tutor_context_window_messages
            )
            history = select_conversation_window(
                recent_messages,
                max_messages=self.settings.tutor_context_window_messages,
                max_chars=self.settings.tutor_max_history_chars,
            )
        else:
            history = []

        await self.conversations.add_message(
            conversation_id=conversation.id,
            role="user",
            content=payload.message,
            mode=mode,
            language=language,
        )

        output = await self.orchestrator.run_tutor_turn(
            student_context=student_context,
            question=payload.message,
            mode=mode,
            language=language,
            history=history,
            grade_id=student.grade_id,
            subject_id=active_subject_id,
            stream=student.stream,
        )
        citations = _chunks_to_citations(output.retrieved_chunks)
        visuals_raw: list[dict] = []
        web_sources_raw: list[dict] = []
        if self.settings.enable_web_visuals:
            visuals_raw, web_sources_raw = await fetch_visuals_and_web_sources(
                output.generation.visual_query,
                fallback_concepts=output.generation.detected_concepts,
                timeout_seconds=self.settings.web_visuals_timeout_seconds,
            )

        assistant_msg = await self.conversations.add_message(
            conversation_id=conversation.id,
            role="assistant",
            content=output.generation.answer,
            mode=mode,
            language=language,
            curriculum_grounded=output.curriculum_grounded,
            provider_mode=output.generation.provider_mode,
            citations_json=[c.model_dump() for c in citations],
            visual_references_json=visuals_raw,
            web_sources_json=web_sources_raw,
        )
        await self.session.commit()

        return TutorChatResponse(
            conversation_id=conversation.id,
            message_id=assistant_msg.id,
            mode=mode,
            language=language,
            answer=output.generation.answer,
            detected_concepts=output.generation.detected_concepts,
            guiding_question=output.generation.guiding_question,
            hints=output.generation.hints,
            possible_misunderstanding=output.generation.possible_misunderstanding,
            common_mistakes=output.generation.common_mistakes,
            curriculum_grounded=output.curriculum_grounded,
            grounding_note=output.grounding_note,
            sources=citations,
            visual_references=[VisualReferenceResponse(**v) for v in visuals_raw],
            web_sources=[WebSourceResponse(**w) for w in web_sources_raw],
            provider_mode=output.generation.provider_mode,
            model_name=output.generation.model_name,
        )

    async def solve_image(
        self,
        *,
        student: Student,
        raw_bytes: bytes,
        content_type: str | None,
        note: str | None,
        mode: str,
        language: str | None,
        subject_id: uuid.UUID | None,
        topic_id: uuid.UUID | None,
        conversation_id: uuid.UUID | None,
        task_type: str = "question",
        max_marks: float = 4.0,
    ) -> TutorImageResponse:
        if mode not in ("learn", "solve"):
            raise ValidationError("Mode must be 'learn' or 'solve'.")
        if task_type not in ("question", "check_work"):
            raise ValidationError("task_type must be 'question' or 'check_work'.")
        if max_marks < 1.0 or max_marks > 10.0:
            raise ValidationError("max_marks must be between 1 and 10.")
        resolved_lang = language or student.preferred_language

        processed = validate_and_preprocess_image(
            raw_bytes=raw_bytes,
            content_type=content_type,
            max_bytes=self.settings.max_image_upload_bytes,
            max_dimension_px=self.settings.max_image_dimension_px,
        )

        subject_name, chapter_title, topic_title = await self._resolve_subject_and_topic(
            subject_id, topic_id
        )
        weak_topics = await self._get_weak_topic_titles(student.id)
        student_context = StudentService.build_learning_context(
            student,
            weak_topics=weak_topics,
            active_subject=subject_name,
            active_chapter=chapter_title,
            active_topic=topic_title,
        )

        if task_type == "check_work":
            return await self._handle_work_check(
                student=student,
                processed=processed,
                note=note,
                mode=mode,
                resolved_lang=resolved_lang,
                subject_id=subject_id,
                topic_id=topic_id,
                conversation_id=conversation_id,
                subject_name=subject_name,
                student_context=student_context,
                max_marks=max_marks,
            )

        analysis = await self.orchestrator.analyze_image(
            image_bytes=processed.data,
            mime_type=processed.mime_type,
            user_note=note,
            student_context=student_context,
        )

        if not analysis.is_readable or not analysis.extracted_question:
            clarity_msg = (
                analysis.clarity_issue
                or "The question in the image could not be read reliably. Please upload a clearer, well-lit image."
            )
            return TutorImageResponse(
                image_readable=False,
                clarity_issue=clarity_msg,
                extracted_question=None,
                detected_subject=analysis.detected_subject,
                mode=mode,
                language=resolved_lang,
                answer=(
                    f"I could not read the question clearly from this image: {clarity_msg} "
                    "Please retake the photo in good lighting with the text straight and in focus."
                ),
                grounding_note="Image was unreadable; no solution was generated to avoid guessing.",
                image_metadata=processed.to_metadata(),
                provider_mode=analysis.provider_mode,
            )

        conversation = await self._get_or_create_conversation(
            student=student,
            conversation_id=conversation_id,
            title_seed=analysis.extracted_question,
            mode=mode,
            language=resolved_lang,
            subject_id=subject_id,
            topic_id=topic_id,
        )
        recent_messages = await self.conversations.list_recent_messages(
            conversation.id, limit=self.settings.tutor_context_window_messages
        )
        history = select_conversation_window(
            recent_messages,
            max_messages=self.settings.tutor_context_window_messages,
            max_chars=self.settings.tutor_max_history_chars,
        )

        user_prompt = analysis.extracted_question
        await self.conversations.add_message(
            conversation_id=conversation.id,
            role="user",
            content=user_prompt,
            mode=mode,
            language=resolved_lang,
            has_image=True,
            image_metadata=processed.to_metadata(),
        )

        output = await self.orchestrator.run_tutor_turn(
            student_context=student_context,
            question=user_prompt,
            mode=mode,
            language=resolved_lang,
            history=history,
            grade_id=student.grade_id,
            subject_id=subject_id or conversation.subject_id,
            stream=student.stream,
        )
        citations = _chunks_to_citations(output.retrieved_chunks)
        visuals_raw: list[dict] = []
        web_sources_raw: list[dict] = []
        if self.settings.enable_web_visuals:
            visuals_raw, web_sources_raw = await fetch_visuals_and_web_sources(
                output.generation.visual_query,
                fallback_concepts=output.generation.detected_concepts or analysis.detected_concepts,
                timeout_seconds=self.settings.web_visuals_timeout_seconds,
            )

        assistant_msg = await self.conversations.add_message(
            conversation_id=conversation.id,
            role="assistant",
            content=output.generation.answer,
            mode=mode,
            language=resolved_lang,
            curriculum_grounded=output.curriculum_grounded,
            provider_mode=output.generation.provider_mode,
            citations_json=[c.model_dump() for c in citations],
            visual_references_json=visuals_raw,
            web_sources_json=web_sources_raw,
        )
        await self.session.commit()

        return TutorImageResponse(
            conversation_id=conversation.id,
            message_id=assistant_msg.id,
            image_readable=True,
            extracted_question=analysis.extracted_question,
            detected_subject=analysis.detected_subject or subject_name,
            mode=mode,
            language=resolved_lang,
            answer=output.generation.answer,
            detected_concepts=output.generation.detected_concepts or analysis.detected_concepts,
            guiding_question=output.generation.guiding_question,
            hints=output.generation.hints,
            common_mistakes=output.generation.common_mistakes,
            curriculum_grounded=output.curriculum_grounded,
            grounding_note=output.grounding_note,
            sources=citations,
            visual_references=[VisualReferenceResponse(**v) for v in visuals_raw],
            web_sources=[WebSourceResponse(**w) for w in web_sources_raw],
            image_metadata=processed.to_metadata(),
            provider_mode=output.generation.provider_mode,
        )

    async def _handle_work_check(
        self,
        *,
        student: Student,
        processed,
        note: str | None,
        mode: str,
        resolved_lang: str,
        subject_id: uuid.UUID | None,
        topic_id: uuid.UUID | None,
        conversation_id: uuid.UUID | None,
        subject_name: str | None,
        student_context,
        max_marks: float,
    ) -> TutorImageResponse:
        work = await self.orchestrator.grade_handwritten_work(
            image_bytes=processed.data,
            mime_type=processed.mime_type,
            user_note=note,
            mode=mode,
            language=resolved_lang,
            max_marks=max_marks,
            student_context=student_context,
        )

        if not work.is_readable:
            clarity_msg = (
                work.clarity_issue
                or "Your handwritten work could not be read reliably. Please upload a sharper, well-lit photo."
            )
            return TutorImageResponse(
                task_type="check_work",
                image_readable=False,
                clarity_issue=clarity_msg,
                extracted_question=None,
                detected_subject=work.detected_subject,
                mode=mode,
                language=resolved_lang,
                answer=(
                    f"I could not read your handwritten steps clearly: {clarity_msg} "
                    "Please retake the photo directly above the page in good lighting."
                ),
                grounding_note="Image was unreadable; no marks were awarded to avoid guessing.",
                image_metadata=processed.to_metadata(),
                provider_mode=work.provider_mode,
            )

        work_check_resp = _normalize_work_check(work, max_marks)
        query_seed = work.extracted_question or note or ""
        chunks: list[RetrievedContextChunk] = []
        if query_seed.strip():
            chunks = await self.orchestrator.retriever.retrieve(
                query=query_seed,
                grade_id=student.grade_id,
                subject_id=subject_id,
                stream=student.stream,
                language=resolved_lang,
            )
        citations = _chunks_to_citations(chunks)
        grounded = bool(citations)
        grounding_note = (
            f"Checked with {len(citations)} retrieved reference chunk(s) matching Grade {student_context.grade_number}"
            + (f" {subject_name}." if subject_name else ".")
            if grounded
            else "Graded using NEB partial step-marking rules without matching textbook citations."
        )

        title_seed = f"Work check: {work.extracted_question or note or 'Handwritten solution'}"
        conversation = await self._get_or_create_conversation(
            student=student,
            conversation_id=conversation_id,
            title_seed=title_seed,
            mode=mode,
            language=resolved_lang,
            subject_id=subject_id,
            topic_id=topic_id,
        )
        user_content = f"[Check My Work] {work.extracted_question or note or 'Handwritten solution attempt'}"
        await self.conversations.add_message(
            conversation_id=conversation.id,
            role="user",
            content=user_content,
            mode=mode,
            language=resolved_lang,
            has_image=True,
            image_metadata={**processed.to_metadata(), "task_type": "check_work"},
        )
        assistant_msg = await self.conversations.add_message(
            conversation_id=conversation.id,
            role="assistant",
            content=work.answer,
            mode=mode,
            language=resolved_lang,
            curriculum_grounded=grounded,
            provider_mode=work.provider_mode,
            citations_json=[c.model_dump() for c in citations],
            image_metadata={
                "task_type": "check_work",
                "work_check": work_check_resp.model_dump(),
            },
        )
        await self.session.commit()

        return TutorImageResponse(
            conversation_id=conversation.id,
            message_id=assistant_msg.id,
            task_type="check_work",
            image_readable=True,
            extracted_question=work.extracted_question,
            detected_subject=work.detected_subject or subject_name,
            mode=mode,
            language=resolved_lang,
            answer=work.answer,
            detected_concepts=work.detected_concepts,
            guiding_question=work.guiding_question,
            hints=work.hints,
            common_mistakes=work.common_mistakes,
            work_check=work_check_resp,
            curriculum_grounded=grounded,
            grounding_note=grounding_note,
            sources=citations,
            image_metadata=processed.to_metadata(),
            provider_mode=work.provider_mode,
        )

    async def list_conversations(
        self, student: Student, *, limit: int = 20, offset: int = 0
    ) -> list[ConversationSummaryResponse]:
        items = await self.conversations.list_for_student(student.id, limit=limit, offset=offset)
        return [ConversationSummaryResponse.model_validate(item) for item in items]

    async def get_conversation_detail(
        self, student: Student, conversation_id: uuid.UUID
    ) -> ConversationDetailResponse:
        conversation = await self.conversations.get_conversation(
            conversation_id, include_messages=True
        )
        if conversation is None:
            raise NotFoundError("Conversation not found.")
        if conversation.student_id != student.id:
            raise ForbiddenError("You do not have access to this conversation.")
        return ConversationDetailResponse(
            id=conversation.id,
            subject_id=conversation.subject_id,
            topic_id=conversation.topic_id,
            title=conversation.title,
            mode=conversation.mode,
            language=conversation.language,
            created_at=conversation.created_at,
            updated_at=conversation.updated_at,
            messages=[MessageResponse.model_validate(m) for m in conversation.messages],
        )

    async def delete_conversation(self, student: Student, conversation_id: uuid.UUID) -> None:
        conversation = await self.conversations.get_conversation(
            conversation_id, include_messages=True
        )
        if conversation is None:
            raise NotFoundError("Conversation not found.")
        if conversation.student_id != student.id:
            raise ForbiddenError("You do not have access to this conversation.")
        await self.conversations.delete_conversation(conversation)

    async def delete_all_conversations(self, student: Student) -> int:
        return await self.conversations.delete_all_for_student(student.id)
