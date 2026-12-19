"""Safe in-memory image validation, EXIF stripping, and resizing for multimodal uploads."""

import io
from dataclasses import dataclass

from PIL import Image, ImageOps, UnidentifiedImageError

from app.core.exceptions import ValidationError

ALLOWED_MIME_TYPES: dict[str, str] = {
    "image/jpeg": "JPEG",
    "image/jpg": "JPEG",
    "image/png": "PNG",
    "image/webp": "WEBP",
}

MIN_IMAGE_DIMENSION_PX = 32


@dataclass(frozen=True, slots=True)
class ProcessedImage:
    """Sanitized image bytes ready for multimodal model inference (never persisted on disk)."""

    data: bytes
    mime_type: str
    width: int
    height: int
    format: str
    size_bytes: int
    was_resized: bool

    def to_metadata(self) -> dict[str, int | str | bool]:
        return {
            "mime_type": self.mime_type,
            "format": self.format,
            "width": self.width,
            "height": self.height,
            "size_bytes": self.size_bytes,
            "was_resized": self.was_resized,
        }


def validate_and_preprocess_image(
    *,
    raw_bytes: bytes,
    content_type: str | None,
    max_bytes: int,
    max_dimension_px: int = 2048,
) -> ProcessedImage:
    """Validate upload MIME/size/integrity, strip EXIF, orient, and downscale if oversized."""
    if not raw_bytes:
        raise ValidationError("Uploaded image file is empty.")

    if len(raw_bytes) > max_bytes:
        raise ValidationError(
            f"Image exceeds maximum allowed size of {max_bytes // (1024 * 1024)} MB.",
            error_code="IMAGE_TOO_LARGE",
            status_code=413,
            details={"size_bytes": len(raw_bytes), "max_bytes": max_bytes},
        )

    normalized_mime = (content_type or "").lower().split(";")[0].strip()
    if normalized_mime not in ALLOWED_MIME_TYPES:
        raise ValidationError(
            "Unsupported image format. Allowed types: JPEG, PNG, WebP.",
            error_code="UNSUPPORTED_IMAGE_FORMAT",
            details={"received_content_type": normalized_mime or "unknown"},
        )

    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img.load()
            detected_format = (img.format or ALLOWED_MIME_TYPES[normalized_mime]).upper()
            if detected_format not in {"JPEG", "PNG", "WEBP"}:
                raise ValidationError(
                    "Uploaded file content does not match an allowed image format.",
                    error_code="UNSUPPORTED_IMAGE_FORMAT",
                )

            # Respect camera orientation while dropping EXIF/GPS metadata on re-encode.
            oriented = ImageOps.exif_transpose(img)
            if (
                oriented.mode not in ("RGB", "L", "RGBA")
                or detected_format == "JPEG"
                and oriented.mode != "RGB"
            ):
                oriented = oriented.convert("RGB")

            width, height = oriented.size
            if width < MIN_IMAGE_DIMENSION_PX or height < MIN_IMAGE_DIMENSION_PX:
                raise ValidationError(
                    "Image resolution is too small to read academic text reliably. "
                    "Please upload a clearer photo.",
                    error_code="IMAGE_TOO_SMALL",
                    details={"width": width, "height": height},
                )

            was_resized = False
            if max(width, height) > max_dimension_px:
                oriented.thumbnail((max_dimension_px, max_dimension_px), Image.Resampling.LANCZOS)
                width, height = oriented.size
                was_resized = True

            # Copy pixels into a fresh image to guarantee zero EXIF/comment metadata remains.
            clean_img = Image.new(oriented.mode, oriented.size)
            clean_img.paste(oriented)

            output = io.BytesIO()
            save_format = detected_format
            save_kwargs: dict = {}
            if save_format == "JPEG":
                save_kwargs = {"quality": 90, "optimize": True}
                out_mime = "image/jpeg"
            elif save_format == "WEBP":
                save_kwargs = {"quality": 88}
                out_mime = "image/webp"
            else:
                out_mime = "image/png"

            clean_img.save(output, format=save_format, **save_kwargs)
            cleaned_bytes = output.getvalue()

            return ProcessedImage(
                data=cleaned_bytes,
                mime_type=out_mime,
                width=width,
                height=height,
                format=save_format,
                size_bytes=len(cleaned_bytes),
                was_resized=was_resized,
            )
    except UnidentifiedImageError as exc:
        raise ValidationError(
            "Uploaded file could not be decoded as a valid image.",
            error_code="INVALID_IMAGE_FILE",
        ) from exc
    except OSError as exc:
        raise ValidationError(
            "Uploaded image file is corrupted or unreadable.",
            error_code="INVALID_IMAGE_FILE",
        ) from exc
