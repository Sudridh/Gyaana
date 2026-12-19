"""Unit tests for password hashing, local JWTs, and Supabase HS256 JWT verification."""

import uuid

import jwt
import pytest
from app.core.config import Settings
from app.core.exceptions import UnauthorizedError
from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)


def test_scrypt_password_hash_and_verify() -> None:
    hashed = hash_password("MyStrongPass123!")
    assert hashed.startswith("scrypt$")
    assert "MyStrongPass123!" not in hashed
    assert verify_password("MyStrongPass123!", hashed) is True
    assert verify_password("WrongPassword!", hashed) is False
    assert verify_password("MyStrongPass123!", "malformed-hash") is False


def test_local_jwt_round_trip(test_settings: Settings) -> None:
    uid = uuid.uuid4()
    token, expires_in = create_access_token(
        user_id=uid, email="a@gyaana.edu.np", settings=test_settings
    )
    assert expires_in > 0
    decoded = decode_access_token(token, test_settings)
    assert decoded.user_id == uid
    assert decoded.email == "a@gyaana.edu.np"
    assert decoded.auth_provider == "local"


def test_supabase_hs256_jwt_verification_in_hybrid_mode(test_settings: Settings) -> None:
    uid = uuid.uuid4()
    supa_token = jwt.encode(
        {"sub": str(uid), "email": "supa@gyaana.edu.np", "role": "authenticated"},
        test_settings.supabase_jwt_secret,
        algorithm="HS256",
    )
    decoded = decode_access_token(supa_token, test_settings)
    assert decoded.user_id == uid
    assert decoded.auth_provider == "supabase"


def test_invalid_token_rejected(test_settings: Settings) -> None:
    with pytest.raises(UnauthorizedError):
        decode_access_token("not.a.valid.jwt", test_settings)
