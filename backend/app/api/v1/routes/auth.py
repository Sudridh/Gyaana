"""Authentication routes (local dev/MVP auth + verified caller info)."""

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.deps import get_current_user, get_settings_dep
from app.core.config import Settings
from app.core.exceptions import ForbiddenError
from app.core.security import AuthenticatedUser
from app.db.session import get_db_session
from app.repositories.user_repository import UserRepository
from app.schemas.auth import AuthUserResponse, LoginRequest, RegisterRequest, TokenResponse
from app.services.auth_service import AuthService
from app.services.demo_seed_service import create_demo_student_with_progress

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a local user account (available in local and hybrid AUTH_MODE)",
)
async def register(
    payload: RegisterRequest,
    session: AsyncSession = Depends(get_db_session),
    settings: Settings = Depends(get_settings_dep),
) -> TokenResponse:
    if settings.auth_mode == "supabase":
        raise ForbiddenError(
            "Local registration is disabled when AUTH_MODE=supabase. Authenticate via Supabase Auth."
        )
    service = AuthService(session, settings)
    return await service.register(
        email=str(payload.email),
        password=payload.password,
        full_name=payload.full_name,
    )


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Login with email and password (available in local and hybrid AUTH_MODE)",
)
async def login(
    payload: LoginRequest,
    session: AsyncSession = Depends(get_db_session),
    settings: Settings = Depends(get_settings_dep),
) -> TokenResponse:
    if settings.auth_mode == "supabase":
        raise ForbiddenError(
            "Local login is disabled when AUTH_MODE=supabase. Authenticate via Supabase Auth."
        )
    service = AuthService(session, settings)
    return await service.login(email=str(payload.email), password=payload.password)


@router.post(
    "/demo-with-progress",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a Grade 11 or 12 Science demo student with real DB-graded quiz history (non-production only)",
)
async def demo_with_progress(
    grade: int = Query(default=11, ge=11, le=12),
    session: AsyncSession = Depends(get_db_session),
    settings: Settings = Depends(get_settings_dep),
) -> TokenResponse:
    if settings.app_env == "production" or settings.auth_mode == "supabase":
        raise ForbiddenError("Demo seeding endpoint is disabled in production/supabase mode.")
    return await create_demo_student_with_progress(session, settings, grade_number=grade)


@router.get(
    "/me",
    response_model=AuthUserResponse,
    summary="Return the authenticated caller identity",
)
async def get_auth_me(
    current_user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> AuthUserResponse:
    full_name: str | None = None
    if current_user.auth_provider == "local":
        user = await UserRepository(session).get_by_id(current_user.user_id)
        if user is not None:
            full_name = user.full_name
    return AuthUserResponse(
        user_id=current_user.user_id,
        email=current_user.email,
        full_name=full_name,
        auth_provider=current_user.auth_provider,
        role=current_user.role,
    )
