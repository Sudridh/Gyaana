"""Unit tests for NEB / SEE / Old is Gold exam blueprints and NEB GPA grading."""

from app.ai.interfaces.llm_provider import QuestionGenerationRequest
from app.ai.prompts.assessment_prompts import build_assessment_generation_prompt
from app.domain.assessments.exam_blueprints import (
    compute_neb_grade,
    get_exam_blueprint,
    list_exam_blueprints,
)


def test_exam_blueprints_structure_and_totals() -> None:
    bps = list_exam_blueprints()
    assert {bp.mode for bp in bps} == {"old_is_gold_sprint", "neb_mini_board", "see_model_set"}

    for bp in bps:
        slots = bp.expand_slots()
        assert len(slots) == bp.total_questions
        assert sum(s["max_points"] for s in slots) == bp.full_marks
        assert bp.duration_minutes > 0
        assert bp.pass_percentage == 35.0


def test_compute_neb_grade_boundaries() -> None:
    assert compute_neb_grade(95.0) == ("A+", 4.0, "Outstanding")
    assert compute_neb_grade(80.0) == ("A", 3.6, "Excellent")
    assert compute_neb_grade(72.5) == ("B+", 3.2, "Very Good")
    assert compute_neb_grade(60.0) == ("B", 2.8, "Good")
    assert compute_neb_grade(55.0) == ("C+", 2.4, "Satisfactory")
    assert compute_neb_grade(42.0) == ("C", 2.0, "Acceptable")
    assert compute_neb_grade(35.0) == ("D", 1.6, "Basic")
    assert compute_neb_grade(34.9) == ("NG", 0.0, "Not Graded (Below 35%)")


def test_assessment_prompt_includes_old_is_gold_grid_and_no_fake_year_rule() -> None:
    bp = get_exam_blueprint("old_is_gold_sprint")
    assert bp is not None
    req = QuestionGenerationRequest(
        grade_number=11,
        grade_name="Grade 11",
        stream="science",
        subject_name="Physics",
        chapter_title="Mechanics",
        topic_title="Newton's Laws of Motion",
        learning_objective="Apply F = ma",
        difficulty="medium",
        question_types=["mcq", "short_answer", "exam_oriented"],
        question_count=bp.total_questions,
        language="en",
        exam_mode=bp.mode,
        pyq_pattern_focus="derivations_and_laws",
        section_slots=bp.expand_slots(),
    )
    prompt = build_assessment_generation_prompt(req)
    assert "Old is Gold High-Yield Drill" in prompt
    assert "Group A" in prompt
    assert "Group B" in prompt
    assert "Group C" in prompt
    assert "NEVER fabricate specific historical exam years" in prompt
    assert "Derivations & Laws Heavy" in prompt
