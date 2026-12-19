"""Structured logging with request ID context and secret redaction."""

import contextvars
import logging
import re
import sys

request_id_var: contextvars.ContextVar[str] = contextvars.ContextVar("request_id", default="-")

_SENSITIVE_PATTERN = re.compile(
    r"(bearer\s+)[A-Za-z0-9\-._~+/]+=*|"
    r"(api[_-]?key[\"']?\s*[:=]\s*[\"']?)[^\"'\s,}]+|"
    r"(password[\"']?\s*[:=]\s*[\"']?)[^\"'\s,}]+|"
    r"(secret[\"']?\s*[:=]\s*[\"']?)[^\"'\s,}]+",
    re.IGNORECASE,
)


def redact_sensitive(message: str) -> str:
    """Redact credentials, bearer tokens, and API keys from log strings."""

    def _replace(match: re.Match[str]) -> str:
        prefix = next(group for group in match.groups() if group is not None)
        return f"{prefix}[REDACTED]"

    return _SENSITIVE_PATTERN.sub(_replace, message)


class RequestContextFilter(logging.Filter):
    """Attach request ID and redact sensitive strings before emitting logs."""

    def filter(self, record: logging.LogRecord) -> bool:
        record.request_id = request_id_var.get()
        if isinstance(record.msg, str):
            record.msg = redact_sensitive(record.msg)
        return True


def configure_logging(level: str = "INFO") -> None:
    """Configure consistent application logging."""
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(
        logging.Formatter(
            fmt="%(asctime)s | %(levelname)-8s | req=%(request_id)s | %(name)s | %(message)s",
            datefmt="%Y-%m-%dT%H:%M:%S%z",
        )
    )
    handler.addFilter(RequestContextFilter())

    root_logger = logging.getLogger()
    root_logger.handlers.clear()
    root_logger.addHandler(handler)
    root_logger.setLevel(level.upper())

    logging.getLogger("uvicorn.access").setLevel(logging.WARNING)
    logging.getLogger("httpx").setLevel(logging.WARNING)


def get_logger(name: str) -> logging.Logger:
    return logging.getLogger(name)
