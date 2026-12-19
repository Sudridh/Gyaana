"""NEB curriculum browsing and live RAG document upload routes."""

import tempfile
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, Query, Response, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.interfaces.llm_provider import LLMProvider
from app.api.v1.deps import get_current_student, get_provider_dep, get_settings_dep
from app.core.config import Settings
from app.core.exceptions import NotFoundError, ValidationError
from app.db.models.student import Student
from app.db.session import get_db_session
from app.knowledge.ingestion import ingest_document_file
from app.repositories.curriculum_repository import CurriculumRepository
from app.schemas.curriculum import (
    ChapterResponse,
    CurriculumDocumentResponse,
    DocumentChunksResponse,
    DocumentUploadResponse,
    GradeResponse,
    SubjectResponse,
    TopicResponse,
)
from app.services.curriculum_service import CurriculumService

router = APIRouter(prefix="/curriculum", tags=["Curriculum"])

_ALLOWED_DOC_EXTENSIONS = {".pdf", ".md", ".markdown", ".txt"}


@router.get("/grades", response_model=list[GradeResponse], summary="List active NEB grades")
async def list_grades(session: AsyncSession = Depends(get_db_session)) -> list[GradeResponse]:
    return await CurriculumService(session).list_grades()


@router.get("/subjects", response_model=list[SubjectResponse], summary="List curriculum subjects")
async def list_subjects(
    grade_id: uuid.UUID | None = Query(default=None),
    stream: str | None = Query(default=None),
    session: AsyncSession = Depends(get_db_session),
) -> list[SubjectResponse]:
    return await CurriculumService(session).list_subjects(grade_id=grade_id, stream=stream)


@router.get("/chapters", response_model=list[ChapterResponse], summary="List chapters")
async def list_chapters(
    subject_id: uuid.UUID | None = Query(default=None),
    session: AsyncSession = Depends(get_db_session),
) -> list[ChapterResponse]:
    return await CurriculumService(session).list_chapters(subject_id=subject_id)


@router.get("/topics", response_model=list[TopicResponse], summary="List topics and objectives")
async def list_topics(
    chapter_id: uuid.UUID | None = Query(default=None),
    subject_id: uuid.UUID | None = Query(default=None),
    session: AsyncSession = Depends(get_db_session),
) -> list[TopicResponse]:
    return await CurriculumService(session).list_topics(
        chapter_id=chapter_id, subject_id=subject_id
    )


@router.get(
    "/documents",
    response_model=list[CurriculumDocumentResponse],
    summary="List ingested knowledge documents available for RAG retrieval",
)
async def list_documents(
    grade_id: uuid.UUID | None = Query(default=None),
    subject_id: uuid.UUID | None = Query(default=None),
    session: AsyncSession = Depends(get_db_session),
) -> list[CurriculumDocumentResponse]:
    return await CurriculumService(session).list_documents(grade_id=grade_id, subject_id=subject_id)


@router.post(
    "/documents/upload",
    response_model=DocumentUploadResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload a PDF, Markdown, or text study note and ingest it into RAG",
)
async def upload_document(
    file: UploadFile = File(..., description="Curriculum document (.pdf, .md, or .txt)"),
    title: str | None = Form(default=None, max_length=240),
    subject_id: uuid.UUID | None = Form(default=None),
    grade_id: uuid.UUID | None = Form(default=None),
    stream: str | None = Form(default=None, max_length=32),
    language: str = Form(default="en"),
    source_type: str = Form(default="uploaded_study_note", max_length=48),
    license_note: str | None = Form(default=None, max_length=500),
    student: Student = Depends(get_current_student),
    session: AsyncSession = Depends(get_db_session),
    provider: LLMProvider = Depends(get_provider_dep),
    settings: Settings = Depends(get_settings_dep),
) -> DocumentUploadResponse:
    if language not in ("en", "ne", "ne_roman", "mixed"):
        raise ValidationError("Invalid language. Allowed values: en, ne, ne_roman, mixed.")

    raw_filename = Path(file.filename or "document.txt").name
    suffix = Path(raw_filename).suffix.lower()
    if suffix not in _ALLOWED_DOC_EXTENSIONS:
        raise ValidationError(
            "Unsupported document format. Allowed extensions: .pdf, .md, .markdown, .txt.",
            error_code="UNSUPPORTED_DOCUMENT_FORMAT",
            details={"received_extension": suffix or "none"},
        )

    raw_bytes = await file.read(settings.max_document_upload_bytes + 1)
    if not raw_bytes:
        raise ValidationError("Uploaded document file is empty.")
    if len(raw_bytes) > settings.max_document_upload_bytes:
        raise ValidationError(
            f"Document exceeds maximum allowed size of {settings.max_document_upload_mb} MB.",
            error_code="DOCUMENT_TOO_LARGE",
            status_code=413,
        )

    repo = CurriculumRepository(session)
    resolved_grade_id = grade_id or student.grade_id
    resolved_stream = stream.strip().lower() if stream else student.stream
    if subject_id is not None and await repo.get_subject_by_id(subject_id) is None:
        raise NotFoundError("Selected subject not found.")
    if await repo.get_grade_by_id(resolved_grade_id) is None:
        raise NotFoundError("Selected curriculum grade not found.")

    doc_title = (title.strip() if title and title.strip() else Path(raw_filename).stem)[:240]

    with tempfile.TemporaryDirectory() as tmpdir:
        safe_path = Path(tmpdir) / raw_filename
        safe_path.write_bytes(raw_bytes)
        try:
            result = await ingest_document_file(
                session=session,
                provider=provider,
                settings=settings,
                file_path=safe_path,
                title=doc_title,
                source_type=source_type.strip() or "uploaded_study_note",
                license_note=(license_note.strip() if license_note else None),
                grade_id=resolved_grade_id,
                subject_id=subject_id,
                stream=resolved_stream,
                language=language,
            )
        except ValueError as exc:
            raise ValidationError(str(exc), error_code="DOCUMENT_EMPTY") from exc

    return DocumentUploadResponse(
        document=CurriculumDocumentResponse.model_validate(result.document),
        chunks_created=result.chunks_created,
        skipped_duplicate=result.skipped_duplicate,
        embedding_model=provider.embedding_model_name,
        provider_mode=provider.provider_mode,
    )


@router.get(
    "/documents/{document_id}/chunks",
    response_model=DocumentChunksResponse,
    summary="Preview extracted text chunks for an indexed curriculum document",
)
async def get_document_chunks(
    document_id: uuid.UUID,
    limit: int = Query(default=30, ge=1, le=100),
    session: AsyncSession = Depends(get_db_session),
) -> DocumentChunksResponse:
    return await CurriculumService(session).get_document_chunks(document_id, limit=limit)


@router.delete(
    "/documents/{document_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
    summary="Delete an uploaded study note and its indexed RAG chunks",
)
async def delete_document(
    document_id: uuid.UUID,
    _student: Student = Depends(get_current_student),
    session: AsyncSession = Depends(get_db_session),
) -> Response:
    await CurriculumService(session).delete_document(document_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
