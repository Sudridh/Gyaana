"""Curriculum API schemas."""

import uuid

from pydantic import BaseModel, ConfigDict


class GradeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    code: str
    name: str
    grade_number: int
    description: str | None = None
    available_streams: list[str]
    is_active: bool


class SubjectResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    grade_id: uuid.UUID
    code: str
    name: str
    stream: str
    description: str | None = None
    is_compulsory: bool


class ChapterResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    subject_id: uuid.UUID
    chapter_number: int
    title: str
    description: str | None = None


class LearningObjectiveResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    topic_id: uuid.UUID
    code: str
    statement: str
    bloom_level: str


class TopicResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    chapter_id: uuid.UUID
    slug: str
    title: str
    description: str | None = None
    display_order: int
    prerequisite_topic_ids: list[str]
    learning_objectives: list[LearningObjectiveResponse] = []


class CurriculumDocumentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    title: str
    source_filename: str
    source_type: str
    license_note: str | None = None
    grade_id: uuid.UUID | None = None
    subject_id: uuid.UUID | None = None
    stream: str | None = None
    language: str
    total_chunks: int


class DocumentUploadResponse(BaseModel):
    document: CurriculumDocumentResponse
    chunks_created: int
    skipped_duplicate: bool
    embedding_model: str
    provider_mode: str


class KnowledgeChunkPreviewResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    chunk_index: int
    section_title: str | None = None
    page_number: int | None = None
    content: str
    token_count: int


class DocumentChunksResponse(BaseModel):
    document: CurriculumDocumentResponse
    chunks: list[KnowledgeChunkPreviewResponse]
