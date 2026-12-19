"""Student progress analytics and weakness detection routes."""

import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_current_student
from app.db.models.student import Student
from app.db.session import get_db_session
from app.schemas.progress import (
    ProgressOverviewResponse,
    SubjectProgressItem,
    TopicProgressItem,
    WeaknessesResponse,
)
from app.services.analytics_service import AnalyticsService

router = APIRouter(prefix="/progress", tags=["Progress & Analytics"])


@router.get(
    "/overview",
    response_model=ProgressOverviewResponse,
    summary="Get overall student assessment performance derived from persisted records",
)
async def get_progress_overview(
    student: Student = Depends(get_current_student),
    session: AsyncSession = Depends(get_db_session),
) -> ProgressOverviewResponse:
    return await AnalyticsService(session).get_overview(student.id)


@router.get(
    "/subjects",
    response_model=list[SubjectProgressItem],
    summary="Get subject-wise student performance",
)
async def get_subject_progress(
    student: Student = Depends(get_current_student),
    session: AsyncSession = Depends(get_db_session),
) -> list[SubjectProgressItem]:
    return await AnalyticsService(session).get_subject_progress(student.id)


@router.get(
    "/topics",
    response_model=list[TopicProgressItem],
    summary="Get topic-wise accuracy, mastery status, difficulty breakdown, and trends",
)
async def get_topic_progress(
    subject_id: uuid.UUID | None = Query(default=None),
    student: Student = Depends(get_current_student),
    session: AsyncSession = Depends(get_db_session),
) -> list[TopicProgressItem]:
    return await AnalyticsService(session).get_topic_progress(student.id, subject_id=subject_id)


@router.get(
    "/weaknesses",
    response_model=WeaknessesResponse,
    summary="Get detected weak topics separated from developing and insufficient-data topics",
)
async def get_weaknesses(
    subject_id: uuid.UUID | None = Query(default=None),
    student: Student = Depends(get_current_student),
    session: AsyncSession = Depends(get_db_session),
) -> WeaknessesResponse:
    return await AnalyticsService(session).get_weaknesses(student.id, subject_id=subject_id)
