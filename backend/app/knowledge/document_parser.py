"""Document parsers for PDF (PyMuPDF), Markdown, and plain text files."""

from dataclasses import dataclass
from pathlib import Path

import pymupdf

from app.core.exceptions import ValidationError


@dataclass(frozen=True, slots=True)
class ParsedSegment:
    """Extracted text segment with optional 1-based page number and section title."""

    text: str
    page_number: int | None = None
    section_title: str | None = None


def parse_pdf_file(file_path: Path) -> list[ParsedSegment]:
    """Extract page-by-page text from a PDF preserving real 1-based page numbers."""
    segments: list[ParsedSegment] = []
    with pymupdf.open(str(file_path)) as doc:
        for page_index, page in enumerate(doc):
            text = page.get_text("text").strip()
            if text:
                segments.append(ParsedSegment(text=text, page_number=page_index + 1))
    return segments


def parse_markdown_file(file_path: Path) -> list[ParsedSegment]:
    """Split a Markdown study note into sections while preserving heading metadata."""
    content = file_path.read_text(encoding="utf-8")
    segments: list[ParsedSegment] = []
    current_heading: str | None = None
    buffer: list[str] = []

    def _flush() -> None:
        text = "\n".join(buffer).strip()
        if text:
            segments.append(
                ParsedSegment(text=text, page_number=None, section_title=current_heading)
            )

    for line in content.splitlines():
        stripped = line.strip()
        if stripped.startswith("#"):
            _flush()
            buffer.clear()
            current_heading = stripped.lstrip("#").strip()
        else:
            buffer.append(line)
    _flush()
    return segments


def parse_text_file(file_path: Path) -> list[ParsedSegment]:
    text = file_path.read_text(encoding="utf-8").strip()
    return (
        [ParsedSegment(text=text, page_number=None, section_title=file_path.stem)] if text else []
    )


def parse_document(file_path: Path) -> list[ParsedSegment]:
    """Dispatch document extraction by file extension."""
    if not file_path.exists() or not file_path.is_file():
        raise ValidationError(f"Document file not found: {file_path}")

    suffix = file_path.suffix.lower()
    if suffix == ".pdf":
        return parse_pdf_file(file_path)
    if suffix in (".md", ".markdown"):
        return parse_markdown_file(file_path)
    if suffix == ".txt":
        return parse_text_file(file_path)
    raise ValidationError(
        f"Unsupported document type '{suffix}'. Supported types: .pdf, .md, .txt."
    )
