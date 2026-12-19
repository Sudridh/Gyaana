"""Shared API response schemas (errors, health, pagination)."""

from typing import Any

from pydantic import BaseModel, Field


class ErrorDetail(BaseModel):
    code: str
    message: str
    details: dict[str, Any] | list[Any] | None = None
    request_id: str | None = None


class ErrorResponse(BaseModel):
    error: ErrorDetail


class HealthResponse(BaseModel):
    status: str = Field(examples=["ok"])
    app_name: str
    version: str
    environment: str
    database_connected: bool
    ai_provider: str
    auth_mode: str


class PaginationMeta(BaseModel):
    total: int
    limit: int
    offset: int
