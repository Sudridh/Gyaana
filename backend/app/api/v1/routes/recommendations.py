"""Personalized learning recommendation routes."""

import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_current_student
from app.db.models.student import Student
from app.db.session import get_db_session
from app.schemas.recommendation import RecommendationResponse
from app.services.recommendation_service import RecommendationService

router = APIRouter(prefix="/recommendations", tags=["Recommendations"])


@router.get(
    "",
    response_model=list[RecommendationResponse],
    summary="List prioritized learning recommendations for the authenticated student",
)
async def list_recommendations(
    status: str | None = Query(default=None, pattern="^(pending|completed)$"),
    student: Student = Depends(get_current_student),
    session: AsyncSession = Depends(get_db_session),
) -> list[RecommendationResponse]:
    return await RecommendationService(session).list_recommendations(student.id, status=status)


@router.post(
    "/{recommendation_id}/complete",
    response_model=RecommendationResponse,
    summary="Mark a recommendation as completed",
)
async def complete_recommendation(
    recommendation_id: uuid.UUID,
    student: Student = Depends(get_current_student),
    session: AsyncSession = Depends(get_db_session),
) -> RecommendationResponse:
    return await RecommendationService(session).complete_recommendation(
        student.id, recommendation_id
    )
