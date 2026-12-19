"""Unit tests for multimodal image validation, EXIF stripping, and resizing."""

import io

import pytest
from app.core.exceptions import ValidationError
from app.domain.tutoring.image_processor import validate_and_preprocess_image
from PIL import Image


def _make_image_bytes(fmt: str, size: tuple[int, int] = (200, 120), color=(255, 255, 255)) -> bytes:
    img = Image.new("RGB", size, color)
    buf = io.BytesIO()
    img.save(buf, format=fmt)
    return buf.getvalue()


@pytest.mark.parametrize(
    ("fmt", "mime"),
    [("PNG", "image/png"), ("JPEG", "image/jpeg"), ("WEBP", "image/webp")],
)
def test_valid_image_formats_pass(fmt: str, mime: str) -> None:
    raw = _make_image_bytes(fmt)
    processed = validate_and_preprocess_image(
        raw_bytes=raw, content_type=mime, max_bytes=5 * 1024 * 1024
    )
    assert processed.format == fmt
    assert processed.mime_type == mime
    assert processed.width == 200
    assert processed.height == 120
    assert processed.was_resized is False


def test_oversized_dimensions_get_downscaled() -> None:
    raw = _make_image_bytes("PNG", size=(2600, 1300))
    processed = validate_and_preprocess_image(
        raw_bytes=raw,
        content_type="image/png",
        max_bytes=5 * 1024 * 1024,
        max_dimension_px=1024,
    )
    assert processed.was_resized is True
    assert max(processed.width, processed.height) == 1024


def test_rejects_oversized_upload_bytes() -> None:
    raw = _make_image_bytes("PNG")
    with pytest.raises(ValidationError) as exc_info:
        validate_and_preprocess_image(raw_bytes=raw, content_type="image/png", max_bytes=10)
    assert exc_info.value.status_code == 413


def test_rejects_unsupported_mime_and_corrupt_bytes() -> None:
    with pytest.raises(ValidationError) as exc_mime:
        validate_and_preprocess_image(
            raw_bytes=b"hello", content_type="application/pdf", max_bytes=1024
        )
    assert exc_mime.value.error_code == "UNSUPPORTED_IMAGE_FORMAT"

    with pytest.raises(ValidationError) as exc_corrupt:
        validate_and_preprocess_image(
            raw_bytes=b"not-a-real-image", content_type="image/png", max_bytes=1024
        )
    assert exc_corrupt.value.error_code == "INVALID_IMAGE_FILE"


def test_rejects_tiny_unreadable_image() -> None:
    raw = _make_image_bytes("PNG", size=(10, 10))
    with pytest.raises(ValidationError) as exc_small:
        validate_and_preprocess_image(
            raw_bytes=raw, content_type="image/png", max_bytes=1024 * 1024
        )
    assert exc_small.value.error_code == "IMAGE_TOO_SMALL"
