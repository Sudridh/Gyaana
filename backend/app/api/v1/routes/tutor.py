"""AI tutoring chat, multimodal question solver, and conversation history routes."""

import uuid

from fastapi import APIRouter, Depends, File, Form, Query, Response, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.interfaces.llm_provider import LLMProvider
from app.api.v1.deps import get_current_student, get_provider_dep, get_settings_dep
from app.core.config import Settings
from app.core.exceptions import ValidationError
from app.db.models.student import Student
from app.db.session import get_db_session
from app.schemas.tutor import (
    ConversationDetailResponse,
    ConversationSummaryResponse,
    TutorChatRequest,
    TutorChatResponse,
    TutorImageResponse,
)
from app.services.tutoring_service import TutoringService

router = APIRouter(prefix="/tutor", tags=["Tutoring"])


@router.post(
    "/chat",
    response_model=TutorChatResponse,
    summary="Send a text question to Gyaana in Learn Mode or Solve Mode",
)
async def tutor_chat(
    payload: TutorChatRequest,
    student: Student = Depends(get_current_student),
    session: AsyncSession = Depends(get_db_session),
    provider: LLMProvider = Depends(get_provider_dep),
    settings: Settings = Depends(get_settings_dep),
) -> TutorChatResponse:
    service = TutoringService(session, provider, settings)
    return await service.chat(student, payload)


@router.post(
    "/image",
    response_model=TutorImageResponse,
    summary="Upload a textbook or handwritten question image for multimodal tutoring",
)
async def tutor_image(
    image: UploadFile = File(..., description="JPEG, PNG, or WebP question image"),
    note: str | None = Form(default=None, max_length=1000),
    mode: str = Form(default="learn"),
    language: str | None = Form(default=None),
    subject_id: uuid.UUID | None = Form(default=None),
    topic_id: uuid.UUID | None = Form(default=None),
    conversation_id: uuid.UUID | None = Form(default=None),
    task_type: str = Form(default="question"),
    max_marks: float = Form(default=4.0),
    student: Student = Depends(get_current_student),
    session: AsyncSession = Depends(get_db_session),
    provider: LLMProvider = Depends(get_provider_dep),
    settings: Settings = Depends(get_settings_dep),
) -> TutorImageResponse:
    if language is not None and language not in ("en", "ne", "ne_roman", "mixed"):
        raise ValidationError("Invalid language. Allowed values: en, ne, ne_roman, mixed.")
    raw_bytes = await image.read(settings.max_image_upload_bytes + 1)
    service = TutoringService(session, provider, settings)
    return await service.solve_image(
        student=student,
        raw_bytes=raw_bytes,
        content_type=image.content_type,
        note=note,
        mode=mode.strip().lower(),
        language=language,
        subject_id=subject_id,
        topic_id=topic_id,
        conversation_id=conversation_id,
        task_type=task_type.strip().lower(),
        max_marks=max_marks,
    )


@router.get(
    "/conversations",
    response_model=list[ConversationSummaryResponse],
    summary="List the authenticated student's tutoring conversations",
)
async def list_conversations(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    student: Student = Depends(get_current_student),
    session: AsyncSession = Depends(get_db_session),
    provider: LLMProvider = Depends(get_provider_dep),
    settings: Settings = Depends(get_settings_dep),
) -> list[ConversationSummaryResponse]:
    service = TutoringService(session, provider, settings)
    return await service.list_conversations(student, limit=limit, offset=offset)


@router.get(
    "/conversations/{conversation_id}",
    response_model=ConversationDetailResponse,
    summary="Get a tutoring conversation with full persisted message history",
)
async def get_conversation(
    conversation_id: uuid.UUID,
    student: Student = Depends(get_current_student),
    session: AsyncSession = Depends(get_db_session),
    provider: LLMProvider = Depends(get_provider_dep),
    settings: Settings = Depends(get_settings_dep),
) -> ConversationDetailResponse:
    service = TutoringService(session, provider, settings)
    return await service.get_conversation_detail(student, conversation_id)


@router.delete(
    "/conversations/{conversation_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
    summary="Delete one of the authenticated student's tutoring conversations",
)
async def delete_conversation(
    conversation_id: uuid.UUID,
    student: Student = Depends(get_current_student),
    session: AsyncSession = Depends(get_db_session),
    provider: LLMProvider = Depends(get_provider_dep),
    settings: Settings = Depends(get_settings_dep),
) -> Response:
    service = TutoringService(session, provider, settings)
    await service.delete_conversation(student, conversation_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete(
    "/conversations",
    summary="Delete all tutoring conversations for the authenticated student",
)
async def delete_all_conversations(
    student: Student = Depends(get_current_student),
    session: AsyncSession = Depends(get_db_session),
    provider: LLMProvider = Depends(get_provider_dep),
    settings: Settings = Depends(get_settings_dep),
) -> dict[str, int]:
    service = TutoringService(session, provider, settings)
    deleted = await service.delete_all_conversations(student)
    return {"deleted_count": deleted}
