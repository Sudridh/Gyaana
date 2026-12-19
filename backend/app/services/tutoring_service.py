"""Tutoring service managing conversation persistence, context injection, and multimodal solving."""

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.interfaces.llm_provider import LLMProvider, RetrievedContextChunk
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
    TutorChatRequest,
    TutorChatResponse,
    TutorImageResponse,
)
from app.services.student_service import StudentService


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
        assistant_msg = await self.conversations.add_message(
            conversation_id=conversation.id,
            role="assistant",
            content=output.generation.answer,
            mode=mode,
            language=language,
            curriculum_grounded=output.curriculum_grounded,
            provider_mode=output.generation.provider_mode,
            citations_json=[c.model_dump() for c in citations],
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
    ) -> TutorImageResponse:
        if mode not in ("learn", "solve"):
            raise ValidationError("Mode must be 'learn' or 'solve'.")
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
        assistant_msg = await self.conversations.add_message(
            conversation_id=conversation.id,
            role="assistant",
            content=output.generation.answer,
            mode=mode,
            language=resolved_lang,
            curriculum_grounded=output.curriculum_grounded,
            provider_mode=output.generation.provider_mode,
            citations_json=[c.model_dump() for c in citations],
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
            image_metadata=processed.to_metadata(),
            provider_mode=output.generation.provider_mode,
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
