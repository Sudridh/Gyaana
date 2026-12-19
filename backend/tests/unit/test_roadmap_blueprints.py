"""Unit tests for NEB final exam roadmap blueprints and deterministic readiness/ROI math."""

from app.domain.roadmap.blueprints import (
    ROADMAP_BLUEPRINTS_BY_GRADE,
    build_adaptive_phase_windows,
    compute_unit_effective_mastery,
    compute_unit_roi_score,
    find_subject_blueprint,
)


def test_grade_12_subject_unit_weights_match_official_neb_theory_marks() -> None:
    expected_totals = {
        "PHY-12": 75.0,
        "CHE-12": 75.0,
        "MATH-12": 75.0,
        "BIO-12": 75.0,
        "CS-12": 50.0,
    }
    grade12 = ROADMAP_BLUEPRINTS_BY_GRADE[12]
    assert {bp.subject_code for bp in grade12} == set(expected_totals.keys())

    for bp in grade12:
        expected = expected_totals[bp.subject_code]
        assert bp.theory_full_marks == expected
        assert sum(u.marks_weight for u in bp.units) == expected
        assert sum(g.total_marks for g in bp.paper_groups) == expected


def test_all_grades_blueprints_have_consistent_totals() -> None:
    for grade_num, blueprints in ROADMAP_BLUEPRINTS_BY_GRADE.items():
        assert len(blueprints) >= 2, f"Grade {grade_num} should have multiple subjects"
        for bp in blueprints:
            assert sum(u.marks_weight for u in bp.units) == bp.theory_full_marks
            assert bp.theory_pass_marks < bp.theory_full_marks
            assert all(u.tutor_prompt_seed for u in bp.units)


def test_weighted_mastery_and_roi_prioritization() -> None:
    # Unstarted unit with no quiz data has 0 mastery and full marks ROI.
    m0 = compute_unit_effective_mastery(status="not_started", quiz_accuracy=None)
    assert m0 == 0.0

    # Mastered unit has highest mastery and zero remaining ROI.
    m_done = compute_unit_effective_mastery(status="mastered", quiz_accuracy=None)
    assert m_done == 1.0
    assert compute_unit_roi_score(marks_weight=21.0, effective_mastery=m_done) == 0.0

    # Higher-mark unit beats lower-mark unit at equal mastery, and weakness boosts ROI.
    roi_elec = compute_unit_roi_score(
        marks_weight=21.0, effective_mastery=0.35, is_weak_in_quizzes=False
    )
    roi_thermo = compute_unit_roi_score(
        marks_weight=7.0, effective_mastery=0.35, is_weak_in_quizzes=False
    )
    roi_elec_weak = compute_unit_roi_score(
        marks_weight=21.0, effective_mastery=0.35, is_weak_in_quizzes=True
    )
    assert roi_elec > roi_thermo
    assert roi_elec_weak > roi_elec


def test_adaptive_phase_windows_cover_exact_days_left() -> None:
    for days in (14, 30, 60):
        phases = build_adaptive_phase_windows(days)
        assert len(phases) == 4
        assert phases[0].day_start == 1
        assert phases[-1].day_end == days
        for i in range(1, len(phases)):
            assert phases[i].day_start == phases[i - 1].day_end + 1

    cs12 = find_subject_blueprint(12, "cs-12")
    assert cs12 is not None
    assert cs12.exam_duration_minutes == 120
    assert cs12.theory_pass_marks == 18.0
