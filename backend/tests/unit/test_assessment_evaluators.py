"""Unit tests for deterministic MCQ/numerical evaluators, validator, and rubric clamping."""

import pytest
from app.ai.interfaces.llm_provider import GeneratedOptionDTO, GeneratedQuestionDTO
from app.core.exceptions import AIProviderError
from app.db.models.assessment import AnswerOption, Question
from app.domain.assessments.evaluators import (
    clamp_rubric_evaluation,
    evaluate_mcq,
    evaluate_numerical,
    parse_numeric_value,
)
from app.domain.assessments.validator import validate_generated_question


def _mcq_question() -> Question:
    q = Question(
        question_type="mcq",
        difficulty="easy",
        prompt="Net force equals?",
        expected_answer="A",
        explanation="F = ma.",
        max_points=1.0,
    )
    q.options = [
        AnswerOption(label="A", text="mass * acceleration", is_correct=True),
        AnswerOption(label="B", text="mass * velocity", is_correct=False),
        AnswerOption(label="C", text="mass / time", is_correct=False),
        AnswerOption(label="D", text="velocity / distance", is_correct=False),
    ]
    return q


def _num_question(expected: str = "10", unit: str | None = "N") -> Question:
    return Question(
        question_type="numerical",
        difficulty="medium",
        prompt="Compute net force.",
        expected_answer=expected,
        expected_unit=unit,
        explanation="F = m * a.",
        max_points=2.0,
    )


def test_mcq_deterministic_grading() -> None:
    q = _mcq_question()
    assert evaluate_mcq(q, "a").is_correct is True
    assert evaluate_mcq(q, "mass * acceleration").score_awarded == 1.0
    assert evaluate_mcq(q, "B").is_correct is False
    assert evaluate_mcq(q, "B").score_awarded == 0.0


def test_numerical_parser_and_unit_normalization() -> None:
    val, unit = parse_numeric_value("F = 3 x 10^2 N")
    assert val == pytest.approx(300.0)
    assert unit == "N"

    frac_val, frac_unit = parse_numeric_value("3/2 m/s^2")
    assert frac_val == pytest.approx(1.5)
    assert frac_unit == "m/s^2"

    q = _num_question("10", "N")
    assert evaluate_numerical(q, "10 kg*m/s^2").is_correct is True
    assert evaluate_numerical(q, "0.01 kN").is_correct is True
    # Missing unit -> partial credit (not falsely marked full or zero)
    missing_unit = evaluate_numerical(q, "10")
    assert missing_unit.is_correct is False
    assert missing_unit.score_awarded == pytest.approx(1.4)
    # Wrong value
    assert evaluate_numerical(q, "25 N").score_awarded == 0.0


def test_validator_rejects_malformed_mcq_answer_keys() -> None:
    bad_mcq = GeneratedQuestionDTO(
        question_type="mcq",
        difficulty="easy",
        prompt="Which unit measures force?",
        topic_name="Newton's Laws",
        expected_answer="E",
        explanation="Newton is the SI unit of force.",
        options=[
            GeneratedOptionDTO("A", "Newton"),
            GeneratedOptionDTO("B", "Joule"),
            GeneratedOptionDTO("C", "Watt"),
            GeneratedOptionDTO("D", "Pascal"),
        ],
    )
    with pytest.raises(AIProviderError):
        validate_generated_question(bad_mcq)


def test_rubric_score_clamping_prevents_out_of_range_scores() -> None:
    over = clamp_rubric_evaluation(
        raw_score=9.5, max_points=2.0, feedback="Great.", provider_mode="gemini"
    )
    assert over.score_awarded == 2.0
    assert over.is_correct is True

    under = clamp_rubric_evaluation(
        raw_score=-3.0, max_points=2.0, feedback="Needs work.", provider_mode="gemini"
    )
    assert under.score_awarded == 0.0
    assert under.is_correct is False
