"""Adaptive assessment generation, submission, retrieval, and history routes."""

import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.interfaces.llm_provider import LLMProvider
from app.api.v1.deps import get_current_student, get_provider_dep, get_settings_dep
from app.core.config import Settings
from app.db.models.student import Student
from app.db.session import get_db_session
from app.schemas.assessment import (
    AssessmentGenerateRequest,
    AssessmentHistoryItem,
    AssessmentResponse,
    AssessmentSubmitRequest,
    ExamBlueprintResponse,
)
from app.services.assessment_service import AssessmentService, get_exam_blueprints_payload

router = APIRouter(prefix="/assessments", tags=["Assessments"])


@router.get(
    "/blueprints",
    response_model=list[ExamBlueprintResponse],
    summary="List NEB, SEE, and Old is Gold exam simulation blueprints",
)
async def list_blueprints() -> list[ExamBlueprintResponse]:
    return get_exam_blueprints_payload()


@router.post(
    "/generate",
    response_model=AssessmentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Generate an adaptive assessment aligned to grade, subject, topic, and difficulty",
)
async def generate_assessment(
    payload: AssessmentGenerateRequest,
    student: Student = Depends(get_current_student),
    session: AsyncSession = Depends(get_db_session),
    provider: LLMProvider = Depends(get_provider_dep),
    settings: Settings = Depends(get_settings_dep),
) -> AssessmentResponse:
    service = AssessmentService(session, provider, settings)
    return await service.generate_assessment(student, payload)


# NOTE: /history MUST be registered BEFORE /{assessment_id} so FastAPI does not try
# to parse the literal string "history" as a UUID.
@router.get(
    "/history",
    response_model=list[AssessmentHistoryItem],
    summary="List the authenticated student's assessment history",
)
async def list_assessment_history(
    subject_id: uuid.UUID | None = Query(default=None),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    student: Student = Depends(get_current_student),
    session: AsyncSession = Depends(get_db_session),
    provider: LLMProvider = Depends(get_provider_dep),
    settings: Settings = Depends(get_settings_dep),
) -> list[AssessmentHistoryItem]:
    service = AssessmentService(session, provider, settings)
    return await service.list_history(student, subject_id=subject_id, limit=limit, offset=offset)


@router.post(
    "/{assessment_id}/submit",
    response_model=AssessmentResponse,
    summary="Submit answers for evaluation and refresh weakness analytics & recommendations",
)
async def submit_assessment(
    assessment_id: uuid.UUID,
    payload: AssessmentSubmitRequest,
    student: Student = Depends(get_current_student),
    session: AsyncSession = Depends(get_db_session),
    provider: LLMProvider = Depends(get_provider_dep),
    settings: Settings = Depends(get_settings_dep),
) -> AssessmentResponse:
    service = AssessmentService(session, provider, settings)
    return await service.submit_assessment(student, assessment_id, payload)


@router.get(
    "/{assessment_id}",
    response_model=AssessmentResponse,
    summary="Retrieve an assessment (answer keys hidden until submitted)",
)
async def get_assessment(
    assessment_id: uuid.UUID,
    student: Student = Depends(get_current_student),
    session: AsyncSession = Depends(get_db_session),
    provider: LLMProvider = Depends(get_provider_dep),
    settings: Settings = Depends(get_settings_dep),
) -> AssessmentResponse:
    service = AssessmentService(session, provider, settings)
    return await service.get_assessment(student, assessment_id)
