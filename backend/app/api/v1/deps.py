"""Shared FastAPI dependencies for auth, student context, settings, and AI provider."""

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.interfaces.llm_provider import LLMProvider
from app.ai.providers.factory import get_llm_provider
from app.core.config import Settings, get_settings
from app.core.exceptions import UnauthorizedError
from app.core.security import AuthenticatedUser, decode_access_token
from app.db.models.student import Student
from app.db.session import get_db_session
from app.services.student_service import StudentService

_bearer_scheme = HTTPBearer(auto_error=False)


def get_settings_dep() -> Settings:
    return get_settings()


def get_provider_dep() -> LLMProvider:
    return get_llm_provider()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    settings: Settings = Depends(get_settings_dep),
) -> AuthenticatedUser:
    if credentials is None or not credentials.credentials:
        raise UnauthorizedError("Authentication bearer token is required.")
    return decode_access_token(credentials.credentials, settings)


async def get_current_student(
    current_user: AuthenticatedUser = Depends(get_current_user),
    session: AsyncSession = Depends(get_db_session),
) -> Student:
    service = StudentService(session)
    return await service.get_student_model_by_auth_user(current_user.user_id)
