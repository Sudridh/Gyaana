"""Tutoring and conversation history API schemas."""

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.domain.curriculum.config import PreferredLanguage, TutoringMode


class CitationResponse(BaseModel):
    chunk_id: str
    document_title: str
    source_filename: str
    source_type: str
    section_title: str | None = None
    page_number: int | None = None
    language: str
    similarity: float


class VisualReferenceResponse(BaseModel):
    title: str
    image_url: str
    page_url: str
    caption: str = ""
    source_name: str = "Wikipedia / Wikimedia Commons"


class WebSourceResponse(BaseModel):
    title: str
    url: str
    snippet: str = ""
    domain: str = "en.wikipedia.org"


class TutorChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    mode: TutoringMode = TutoringMode.LEARN
    language: PreferredLanguage | None = None
    subject_id: uuid.UUID | None = None
    topic_id: uuid.UUID | None = None
    conversation_id: uuid.UUID | None = None
    use_history: bool = True


class TutorChatResponse(BaseModel):
    conversation_id: uuid.UUID
    message_id: uuid.UUID
    mode: str
    language: str
    answer: str
    detected_concepts: list[str]
    guiding_question: str | None = None
    hints: list[str] = Field(default_factory=list)
    possible_misunderstanding: str | None = None
    common_mistakes: list[str] = Field(default_factory=list)
    curriculum_grounded: bool
    grounding_note: str
    sources: list[CitationResponse] = Field(default_factory=list)
    visual_references: list[VisualReferenceResponse] = Field(default_factory=list)
    web_sources: list[WebSourceResponse] = Field(default_factory=list)
    provider_mode: str
    model_name: str


class StepMarkResponse(BaseModel):
    step_label: str
    awarded: float
    max_marks: float
    status: str
    comment: str


class WorkCheckResponse(BaseModel):
    student_attempt_summary: str | None = None
    verdict: str
    score_awarded: float
    max_marks: float
    first_error_line: str | None = None
    error_type: str | None = None
    step_marks: list[StepMarkResponse] = Field(default_factory=list)
    what_you_did_right: list[str] = Field(default_factory=list)


class TutorImageResponse(BaseModel):
    conversation_id: uuid.UUID | None = None
    message_id: uuid.UUID | None = None
    task_type: str = "question"
    image_readable: bool
    clarity_issue: str | None = None
    extracted_question: str | None = None
    detected_subject: str | None = None
    mode: str
    language: str
    answer: str
    detected_concepts: list[str] = Field(default_factory=list)
    guiding_question: str | None = None
    hints: list[str] = Field(default_factory=list)
    common_mistakes: list[str] = Field(default_factory=list)
    work_check: WorkCheckResponse | None = None
    curriculum_grounded: bool = False
    grounding_note: str = ""
    sources: list[CitationResponse] = Field(default_factory=list)
    visual_references: list[VisualReferenceResponse] = Field(default_factory=list)
    web_sources: list[WebSourceResponse] = Field(default_factory=list)
    image_metadata: dict
    provider_mode: str


class MessageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    role: str
    content: str
    mode: str
    language: str
    curriculum_grounded: bool
    provider_mode: str | None = None
    citations_json: list[dict] = Field(default_factory=list)
    visual_references_json: list[dict] = Field(default_factory=list)
    web_sources_json: list[dict] = Field(default_factory=list)
    has_image: bool
    image_metadata: dict | None = None
    created_at: datetime


class ConversationSummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    subject_id: uuid.UUID | None = None
    topic_id: uuid.UUID | None = None
    title: str
    mode: str
    language: str
    created_at: datetime
    updated_at: datetime


class ConversationDetailResponse(ConversationSummaryResponse):
    messages: list[MessageResponse] = Field(default_factory=list)
