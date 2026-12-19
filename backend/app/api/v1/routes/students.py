"""Student profile management routes."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_current_user
from app.core.security import AuthenticatedUser
from app.db.session import get_db_session
from app.schemas.student import StudentCreateRequest, StudentResponse, StudentUpdateRequest
from app.services.student_service import StudentService

router = APIRouter(prefix="/students", tags=["Students"])


@router.post(
    "",
    response_model=StudentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create the authenticated user's student profile",
)
async def create_student(
    payload: StudentCreateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> StudentResponse:
    service = StudentService(session)
    return await service.create_profile(current_user.user_id, payload)


@router.get(
    "/me",
    response_model=StudentResponse,
    summary="Get the authenticated student's profile and enrolled subjects",
)
async def get_my_student_profile(
    current_user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> StudentResponse:
    service = StudentService(session)
    return await service.get_profile_by_auth_user(current_user.user_id)


@router.patch(
    "/me",
    response_model=StudentResponse,
    summary="Update the authenticated student's profile or learning preferences",
)
async def update_my_student_profile(
    payload: StudentUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> StudentResponse:
    service = StudentService(session)
    return await service.update_profile(current_user.user_id, payload)
