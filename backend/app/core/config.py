"""Environment-backed application configuration using Pydantic Settings."""

from functools import lru_cache
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Centralized typed settings for the Gyaana backend."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Application
    app_name: str = "Gyaana Backend"
    app_env: Literal["development", "staging", "production", "test"] = "development"
    app_version: str = "0.1.0"
    debug: bool = False
    log_level: str = "INFO"

    # Database
    database_url: str = "sqlite+aiosqlite:///./gyaana.db"

    # Auth
    auth_mode: Literal["local", "supabase", "hybrid"] = "hybrid"
    jwt_secret_key: str = "change-me-in-production-use-at-least-32-chars"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 1440

    supabase_url: str = ""
    supabase_jwt_secret: str = ""
    supabase_jwks_url: str = ""

    # AI provider
    ai_provider: Literal["gemini", "mock"] = "mock"
    gemini_api_key: str = ""
    gemini_tutor_model: str = "gemini-3.5-flash-lite"
    gemini_multimodal_model: str = "gemini-3.5-flash-lite"
    gemini_embedding_model: str = "gemini-embedding-001"
    ai_timeout_seconds: float = Field(default=30.0, gt=0)
    ai_max_retries: int = Field(default=2, ge=0, le=5)

    # Knowledge / RAG
    rag_min_similarity: float = Field(default=0.18, ge=0.0, le=1.0)
    rag_gemini_min_similarity: float = Field(default=0.65, ge=0.0, le=1.0)
    rag_top_k: int = Field(default=4, ge=1, le=20)
    rag_chunk_size_words: int = Field(default=220, ge=40, le=1000)
    rag_chunk_overlap_words: int = Field(default=40, ge=0, le=300)

    # Visual diagrams & verified web sources (Wikipedia / Wikimedia Commons)
    enable_web_visuals: bool = True
    web_visuals_timeout_seconds: float = Field(default=4.0, gt=0)

    # Tutor memory
    tutor_context_window_messages: int = Field(default=10, ge=2, le=50)
    tutor_max_history_chars: int = Field(default=6000, ge=500, le=40000)

    # Uploads
    max_image_upload_mb: int = Field(default=5, ge=1, le=20)
    max_image_dimension_px: int = Field(default=2048, ge=256, le=4096)
    max_document_upload_mb: int = Field(default=10, ge=1, le=50)

    # Security & Rate limiting
    cors_origins: str = "http://localhost:3000,http://localhost:5173"
    rate_limit_enabled: bool = True
    rate_limit_requests_per_minute: int = Field(default=120, ge=1)

    @field_validator("database_url")
    @classmethod
    def normalize_postgres_scheme(cls, value: str) -> str:
        """Accept standard postgres:// URLs and adapt them to asyncpg."""
        if value.startswith("postgres://"):
            return "postgresql+asyncpg://" + value[len("postgres://") :]
        if value.startswith("postgresql://"):
            return "postgresql+asyncpg://" + value[len("postgresql://") :]
        return value

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def max_image_upload_bytes(self) -> int:
        return self.max_image_upload_mb * 1024 * 1024

    @property
    def max_document_upload_bytes(self) -> int:
        return self.max_document_upload_mb * 1024 * 1024

    @property
    def is_postgres(self) -> bool:
        return self.database_url.startswith("postgresql")

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings."""
    return Settings()
