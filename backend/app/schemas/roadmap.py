"""Pydantic schemas for the NEB Final Exam Roadmap API."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

RoadmapStatus = Literal["not_started", "in_progress", "revised", "mastered"]


class ExamSectionSlotResponse(BaseModel):
    group_label: str
    title: str
    question_count: int
    marks_each: float
    total_marks: float
    recommended_minutes: int


class PhaseWindowResponse(BaseModel):
    phase_number: int
    title: str
    subtitle: str
    day_start: int
    day_end: int
    focus_badge: str


class RoadmapUnitResponse(BaseModel):
    unit_slug: str
    subject_code: str
    title: str
    phase: int
    marks_weight: float
    teaching_hours: int
    priority_tier: str
    paper_slots: str
    chapters: list[str]
    must_know_focus: list[str]
    examiner_traps: list[str]
    visual_lab_available: bool
    tutor_prompt_seed: str
    subject_id: str | None = None
    status: RoadmapStatus = "not_started"
    confidence_level: int = 1
    notes: str | None = None
    quiz_accuracy: float | None = None
    quiz_attempts: int = 0
    is_weak_in_quizzes: bool = False
    effective_mastery_pct: float = 0.0
    roi_score: float = 0.0
    updated_at: datetime | None = None


class SubjectTabSummaryResponse(BaseModel):
    subject_code: str
    subject_name: str
    subject_id: str | None = None
    theory_full_marks: float
    practical_full_marks: float
    theory_pass_marks: float
    exam_duration_minutes: int
    readiness_pct: float
    estimated_theory_marks: float
    units_mastered: int
    total_units: int


class HighestRoiActionResponse(BaseModel):
    subject_code: str
    subject_name: str
    subject_id: str | None = None
    unit_slug: str
    unit_title: str
    marks_weight: float
    roi_score: float
    reason: str
    tutor_prompt_seed: str
    visual_lab_available: bool = False


class ActiveSubjectRoadmapResponse(BaseModel):
    subject_code: str
    subject_name: str
    subject_id: str | None = None
    board_exam_name: str
    theory_full_marks: float
    practical_full_marks: float
    theory_pass_marks: float
    exam_duration_minutes: int
    exam_hall_tip: str
    paper_groups: list[ExamSectionSlotResponse]
    readiness_pct: float
    estimated_theory_marks: float
    pass_safe: bool
    units: list[RoadmapUnitResponse]


class RoadmapResponse(BaseModel):
    grade_number: int
    student_grade_number: int
    is_preview_grade: bool
    supported_grades: list[int]
    days_left: int
    overall_readiness_pct: float
    total_units_mastered: int
    total_units: int
    phases: list[PhaseWindowResponse]
    highest_roi_next: HighestRoiActionResponse | None = None
    subjects: list[SubjectTabSummaryResponse]
    active_subject: ActiveSubjectRoadmapResponse


class RoadmapUnitUpdateRequest(BaseModel):
    grade_number: int = Field(ge=10, le=12)
    status: RoadmapStatus
    confidence_level: int = Field(default=2, ge=1, le=3)
    notes: str | None = Field(default=None, max_length=500)


class RoadmapUnitUpdateResponse(BaseModel):
    unit: RoadmapUnitResponse
    subject_readiness_pct: float
    subject_estimated_marks: float
    overall_readiness_pct: float


class RoadmapStrategyRequest(BaseModel):
    grade_number: int = Field(default=12, ge=10, le=12)
    subject_code: str | None = Field(default=None, max_length=32)
    days_left: int = Field(default=30, ge=7, le=180)
    language: str | None = None


class RoadmapStrategyResponse(BaseModel):
    grade_number: int
    subject_code: str
    subject_name: str
    days_left: int
    language: str
    strategy_markdown: str
    priority_units: list[str]
    provider_mode: str
    model_name: str
