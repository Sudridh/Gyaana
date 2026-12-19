"""Authentication utilities supporting local JWTs and Supabase JWT verification."""

import base64
import hashlib
import hmac
import secrets
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Literal

import jwt
from jwt import InvalidTokenError, PyJWKClient

from app.core.config import Settings
from app.core.exceptions import UnauthorizedError

_SCRYPT_N = 2**14
_SCRYPT_R = 8
_SCRYPT_P = 1
_SCRYPT_DKLEN = 32

_jwks_clients: dict[str, PyJWKClient] = {}


@dataclass(frozen=True, slots=True)
class AuthenticatedUser:
    """Verified caller identity extracted from a local or Supabase JWT."""

    user_id: uuid.UUID
    email: str | None
    auth_provider: Literal["local", "supabase"]
    role: str = "student"


def hash_password(password: str) -> str:
    """Hash a password with stdlib scrypt and a per-user random salt."""
    salt = secrets.token_bytes(16)
    derived = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=_SCRYPT_N,
        r=_SCRYPT_R,
        p=_SCRYPT_P,
        dklen=_SCRYPT_DKLEN,
    )
    salt_b64 = base64.b64encode(salt).decode("ascii")
    hash_b64 = base64.b64encode(derived).decode("ascii")
    return f"scrypt${_SCRYPT_N}${_SCRYPT_R}${_SCRYPT_P}${salt_b64}${hash_b64}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a plaintext password against a stored scrypt hash in constant time."""
    try:
        algo, n_s, r_s, p_s, salt_b64, hash_b64 = stored_hash.split("$")
        if algo != "scrypt":
            return False
        salt = base64.b64decode(salt_b64.encode("ascii"))
        expected = base64.b64decode(hash_b64.encode("ascii"))
        derived = hashlib.scrypt(
            password.encode("utf-8"),
            salt=salt,
            n=int(n_s),
            r=int(r_s),
            p=int(p_s),
            dklen=len(expected),
        )
        return hmac.compare_digest(derived, expected)
    except (ValueError, TypeError):
        return False


def create_access_token(
    *,
    user_id: uuid.UUID,
    email: str | None,
    settings: Settings,
    role: str = "student",
) -> tuple[str, int]:
    """Issue a signed local JWT access token and return (token, expires_in_seconds)."""
    now = datetime.now(UTC)
    expires_delta = timedelta(minutes=settings.jwt_expire_minutes)
    exp = now + expires_delta
    payload = {
        "sub": str(user_id),
        "email": email,
        "role": role,
        "iss": "gyaana-local",
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
    }
    token = jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)
    return token, int(expires_delta.total_seconds())


def _get_jwks_client(jwks_url: str) -> PyJWKClient:
    client = _jwks_clients.get(jwks_url)
    if client is None:
        client = PyJWKClient(jwks_url, cache_keys=True)
        _jwks_clients[jwks_url] = client
    return client


def _parse_user_uuid(sub: str | None) -> uuid.UUID:
    if not sub:
        raise UnauthorizedError("Token is missing subject identifier.")
    try:
        return uuid.UUID(str(sub))
    except ValueError as exc:
        raise UnauthorizedError("Token subject must be a valid UUID.") from exc


def _decode_local_token(token: str, settings: Settings) -> AuthenticatedUser:
    payload = jwt.decode(
        token,
        settings.jwt_secret_key,
        algorithms=[settings.jwt_algorithm],
        issuer="gyaana-local",
    )
    return AuthenticatedUser(
        user_id=_parse_user_uuid(payload.get("sub")),
        email=payload.get("email"),
        auth_provider="local",
        role=str(payload.get("role", "student")),
    )


def _decode_supabase_token(token: str, settings: Settings) -> AuthenticatedUser:
    header = jwt.get_unverified_header(token)
    alg = str(header.get("alg", "HS256"))

    decode_options = {"verify_aud": False}
    if alg.startswith("HS") and settings.supabase_jwt_secret:
        payload = jwt.decode(
            token,
            settings.supabase_jwt_secret,
            algorithms=["HS256"],
            options=decode_options,
        )
    else:
        jwks_url = settings.supabase_jwks_url or (
            f"{settings.supabase_url.rstrip('/')}/auth/v1/.well-known/jwks.json"
            if settings.supabase_url
            else ""
        )
        if not jwks_url:
            raise UnauthorizedError("Supabase JWT verification is not configured.")
        signing_key = _get_jwks_client(jwks_url).get_signing_key_from_jwt(token)
        payload = jwt.decode(
            token,
            signing_key.key,
            algorithms=["RS256", "ES256"],
            options=decode_options,
        )

    return AuthenticatedUser(
        user_id=_parse_user_uuid(payload.get("sub")),
        email=payload.get("email"),
        auth_provider="supabase",
        role=str(payload.get("role", "authenticated")),
    )


def decode_access_token(token: str, settings: Settings) -> AuthenticatedUser:
    """Verify a Bearer token according to AUTH_MODE (local, supabase, hybrid)."""
    mode = settings.auth_mode
    errors: list[str] = []

    if mode in ("local", "hybrid"):
        try:
            return _decode_local_token(token, settings)
        except InvalidTokenError as exc:
            errors.append(f"local:{type(exc).__name__}")

    if mode in ("supabase", "hybrid"):
        try:
            return _decode_supabase_token(token, settings)
        except (InvalidTokenError, UnauthorizedError) as exc:
            errors.append(f"supabase:{type(exc).__name__}")

    raise UnauthorizedError(
        "Invalid or expired authentication token.",
        details={"checked": errors} if settings.debug else None,
    )
