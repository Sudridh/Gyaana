"""NEB Final Exam Roadmap REST routes."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.interfaces.llm_provider import LLMProvider
from app.api.v1.deps import get_current_student, get_provider_dep
from app.db.models.student import Student
from app.db.session import get_db_session
from app.schemas.roadmap import (
    RoadmapResponse,
    RoadmapStrategyRequest,
    RoadmapStrategyResponse,
    RoadmapUnitUpdateRequest,
    RoadmapUnitUpdateResponse,
)
from app.services.roadmap_service import RoadmapService

router = APIRouter(prefix="/roadmap", tags=["Exam Roadmap"])


@router.get(
    "",
    response_model=RoadmapResponse,
    summary="Get personalized NEB final exam roadmap fused with student progress & quiz analytics",
)
async def get_exam_roadmap(
    grade_number: int | None = Query(default=None, ge=9, le=12),
    subject_code: str | None = Query(default=None, max_length=32),
    days_left: int = Query(default=30, ge=7, le=180),
    student: Student = Depends(get_current_student),
    session: AsyncSession = Depends(get_db_session),
) -> RoadmapResponse:
    return await RoadmapService(session).get_roadmap(
        student,
        grade_number=grade_number,
        subject_code=subject_code,
        days_left=days_left,
    )


@router.patch(
    "/units/{subject_code}/{unit_slug}",
    response_model=RoadmapUnitUpdateResponse,
    summary="Update student mastery status and confidence for a roadmap unit",
)
async def update_roadmap_unit(
    subject_code: str,
    unit_slug: str,
    payload: RoadmapUnitUpdateRequest,
    student: Student = Depends(get_current_student),
    session: AsyncSession = Depends(get_db_session),
) -> RoadmapUnitUpdateResponse:
    return await RoadmapService(session).update_unit_progress(
        student,
        subject_code=subject_code,
        unit_slug=unit_slug,
        payload=payload,
    )


@router.post(
    "/ai-strategy",
    response_model=RoadmapStrategyResponse,
    summary="Generate an on-demand personalized 7-day NEB exam game plan",
)
async def generate_roadmap_strategy(
    payload: RoadmapStrategyRequest,
    student: Student = Depends(get_current_student),
    session: AsyncSession = Depends(get_db_session),
    provider: LLMProvider = Depends(get_provider_dep),
) -> RoadmapStrategyResponse:
    return await RoadmapService(session).generate_ai_strategy(
        student,
        payload=payload,
        provider=provider,
    )
