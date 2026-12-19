"""FastAPI application factory and entrypoint for Gyaana backend."""

import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.responses import Response

from app.api.v1.router import api_v1_router
from app.api.v1.routes.health import router as health_router
from app.core.config import Settings, get_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging, get_logger, request_id_var
from app.core.rate_limit import RateLimitMiddleware
from app.db.session import dispose_db, init_db

logger = get_logger(__name__)


class RequestIDMiddleware(BaseHTTPMiddleware):
    """Assign and propagate a per-request correlation ID."""

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        req_id = request.headers.get("X-Request-ID") or uuid.uuid4().hex[:16]
        token = request_id_var.set(req_id)
        try:
            response = await call_next(request)
            response.headers["X-Request-ID"] = req_id
            return response
        finally:
            request_id_var.reset(token)


def create_app(settings: Settings | None = None) -> FastAPI:
    """Create and configure the Gyaana FastAPI application instance."""
    cfg = settings or get_settings()
    configure_logging(cfg.log_level)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        init_db(cfg)
        logger.info(
            "Starting %s v%s (env=%s, ai_provider=%s, auth_mode=%s)",
            cfg.app_name,
            cfg.app_version,
            cfg.app_env,
            cfg.ai_provider,
            cfg.auth_mode,
        )
        yield
        await dispose_db()
        logger.info("Shutdown complete.")

    app = FastAPI(
        title=cfg.app_name,
        version=cfg.app_version,
        description=(
            "Backend and AI Intelligence Platform for Gyaana — an NEB-aligned adaptive "
            "educational tutoring platform for Nepali students."
        ),
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=["X-Request-ID"],
    )
    app.add_middleware(
        RateLimitMiddleware,
        requests_per_minute=cfg.rate_limit_requests_per_minute,
        enabled=cfg.rate_limit_enabled,
    )
    app.add_middleware(RequestIDMiddleware)

    register_exception_handlers(app)

    # Root /health alias plus full versioned API under /api/v1
    app.include_router(health_router)
    app.include_router(api_v1_router)

    return app


app = create_app()
