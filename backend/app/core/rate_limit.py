"""Lightweight in-memory sliding-window rate limiter middleware."""

import time
from collections import defaultdict, deque

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.responses import Response

from app.core.logging import request_id_var


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Per-client sliding-window rate limiter (suitable for single-node hackathon MVP)."""

    def __init__(self, app, *, requests_per_minute: int = 120, enabled: bool = True) -> None:
        super().__init__(app)
        self.requests_per_minute = requests_per_minute
        self.enabled = enabled
        self._window_seconds = 60.0
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        if not self.enabled or request.url.path in ("/health", "/api/v1/health"):
            return await call_next(request)

        client_ip = request.client.host if request.client else "unknown"
        now = time.monotonic()
        cutoff = now - self._window_seconds
        timestamps = self._hits[client_ip]

        while timestamps and timestamps[0] <= cutoff:
            timestamps.popleft()

        if len(timestamps) >= self.requests_per_minute:
            return JSONResponse(
                status_code=429,
                content={
                    "error": {
                        "code": "RATE_LIMIT_EXCEEDED",
                        "message": "Too many requests. Please slow down and try again.",
                        "details": {"limit_per_minute": self.requests_per_minute},
                        "request_id": request_id_var.get(),
                    }
                },
                headers={"Retry-After": "60"},
            )

        timestamps.append(now)
        return await call_next(request)
