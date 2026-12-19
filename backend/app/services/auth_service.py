"""Authentication service for local account registration and login."""

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.core.exceptions import ConflictError, UnauthorizedError
from app.core.security import create_access_token, hash_password, verify_password
from app.repositories.user_repository import UserRepository
from app.schemas.auth import AuthUserResponse, TokenResponse


class AuthService:
    def __init__(self, session: AsyncSession, settings: Settings) -> None:
        self.session = session
        self.settings = settings
        self.users = UserRepository(session)

    async def register(
        self,
        *,
        email: str,
        password: str,
        full_name: str | None = None,
    ) -> TokenResponse:
        existing = await self.users.get_by_email(email)
        if existing is not None:
            raise ConflictError("An account with this email already exists.")

        user = await self.users.create(
            email=email,
            password_hash=hash_password(password),
            full_name=full_name,
        )
        await self.session.commit()

        token, expires_in = create_access_token(
            user_id=user.id,
            email=user.email,
            settings=self.settings,
            role=user.role,
        )
        return TokenResponse(
            access_token=token,
            expires_in=expires_in,
            user=AuthUserResponse(
                user_id=user.id,
                email=user.email,
                full_name=user.full_name,
                auth_provider="local",
                role=user.role,
            ),
        )

    async def login(self, *, email: str, password: str) -> TokenResponse:
        user = await self.users.get_by_email(email)
        if user is None or not user.is_active or not verify_password(password, user.password_hash):
            raise UnauthorizedError("Invalid email or password.")

        token, expires_in = create_access_token(
            user_id=user.id,
            email=user.email,
            settings=self.settings,
            role=user.role,
        )
        return TokenResponse(
            access_token=token,
            expires_in=expires_in,
            user=AuthUserResponse(
                user_id=user.id,
                email=user.email,
                full_name=user.full_name,
                auth_provider="local",
                role=user.role,
            ),
        )
