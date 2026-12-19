"""Deterministic evaluators for MCQ and numerical answers, plus rubric score validation."""

import math
import re
from dataclasses import dataclass
from fractions import Fraction

from app.db.models.assessment import Question

_SCI_NUM_RE = re.compile(
    r"^\s*([+-]?\d+(?:\.\d+)?)\s*(?:[x×*]\s*10\s*\^\s*\(?([+-]?\d+)\)?|e([+-]?\d+))?\s*(.*?)\s*$",
    re.IGNORECASE,
)
_FRACTION_RE = re.compile(r"^\s*([+-]?\d+)\s*/\s*(\d+)\s*(.*?)\s*$")

_UNIT_ALIASES: dict[str, tuple[str, float]] = {
    # Force (canonical: n)
    "n": ("n", 1.0),
    "newton": ("n", 1.0),
    "newtons": ("n", 1.0),
    "kg*m/s^2": ("n", 1.0),
    "kgm/s^2": ("n", 1.0),
    "kg*m/s2": ("n", 1.0),
    "kgm/s2": ("n", 1.0),
    "kn": ("n", 1000.0),
    # Acceleration (canonical: m/s^2)
    "m/s^2": ("m/s^2", 1.0),
    "m/s2": ("m/s^2", 1.0),
    "ms^-2": ("m/s^2", 1.0),
    "ms-2": ("m/s^2", 1.0),
    "cm/s^2": ("m/s^2", 0.01),
    "cm/s2": ("m/s^2", 0.01),
    # Velocity (canonical: m/s)
    "m/s": ("m/s", 1.0),
    "ms^-1": ("m/s", 1.0),
    "ms-1": ("m/s", 1.0),
    "km/h": ("m/s", 1.0 / 3.6),
    "kmph": ("m/s", 1.0 / 3.6),
    # Energy / Work (canonical: j)
    "j": ("j", 1.0),
    "joule": ("j", 1.0),
    "joules": ("j", 1.0),
    "n*m": ("j", 1.0),
    "nm": ("j", 1.0),
    "kj": ("j", 1000.0),
    # Power (canonical: w)
    "w": ("w", 1.0),
    "watt": ("w", 1.0),
    "watts": ("w", 1.0),
    "j/s": ("w", 1.0),
    "kw": ("w", 1000.0),
    # Length (canonical: m)
    "m": ("m", 1.0),
    "meter": ("m", 1.0),
    "meters": ("m", 1.0),
    "cm": ("m", 0.01),
    "km": ("m", 1000.0),
    # Mass (canonical: kg)
    "kg": ("kg", 1.0),
    "g": ("kg", 0.001),
    # Time (canonical: s)
    "s": ("s", 1.0),
    "sec": ("s", 1.0),
    "second": ("s", 1.0),
    "seconds": ("s", 1.0),
    "min": ("s", 60.0),
}


@dataclass(frozen=True, slots=True)
class EvaluationOutcome:
    is_correct: bool
    score_awarded: float
    max_points: float
    evaluation_method: str
    feedback: str


def _normalize_unit(raw_unit: str | None) -> tuple[str | None, float]:
    if not raw_unit:
        return None, 1.0
    compact = raw_unit.strip().lower().replace("·", "*").replace("²", "^2").replace(" ", "")
    if not compact:
        return None, 1.0
    if compact in _UNIT_ALIASES:
        return _UNIT_ALIASES[compact]
    return compact, 1.0


def parse_numeric_value(raw_text: str) -> tuple[float | None, str | None]:
    """Parse decimals, signed numbers, fractions (a/b), scientific notation, and trailing units."""
    cleaned = raw_text.strip().replace(",", "")
    if not cleaned:
        return None, None

    # Handle optional leading "x = " or "F = "
    if "=" in cleaned:
        cleaned = cleaned.split("=")[-1].strip()

    frac_match = _FRACTION_RE.match(cleaned)
    if frac_match:
        num = int(frac_match.group(1))
        den = int(frac_match.group(2))
        if den == 0:
            return None, None
        unit = frac_match.group(3).strip() or None
        return float(Fraction(num, den)), unit

    sci_match = _SCI_NUM_RE.match(cleaned)
    if sci_match:
        base = float(sci_match.group(1))
        exp_str = sci_match.group(2) or sci_match.group(3)
        unit = sci_match.group(4).strip() or None
        value = base * (10 ** int(exp_str)) if exp_str is not None else base
        return value, unit

    return None, None


def evaluate_mcq(question: Question, submitted_answer: str) -> EvaluationOutcome:
    """Deterministically grade a multiple-choice question by option label or exact text."""
    expected_label = question.expected_answer.strip().upper()
    cleaned = submitted_answer.strip()
    candidate_label = cleaned.upper()

    correct_option_text = ""
    for opt in question.options:
        if opt.label.upper() == expected_label:
            correct_option_text = opt.text.strip().lower()
            break

    matched = candidate_label == expected_label or (
        bool(correct_option_text) and cleaned.lower() == correct_option_text
    )
    if matched:
        return EvaluationOutcome(
            is_correct=True,
            score_awarded=question.max_points,
            max_points=question.max_points,
            evaluation_method="deterministic_mcq",
            feedback=f"Correct! {question.explanation}",
        )
    return EvaluationOutcome(
        is_correct=False,
        score_awarded=0.0,
        max_points=question.max_points,
        evaluation_method="deterministic_mcq",
        feedback=f"Incorrect. Correct option is {expected_label}. {question.explanation}",
    )


def evaluate_numerical(
    question: Question,
    submitted_answer: str,
    *,
    rel_tolerance: float = 0.02,
    abs_tolerance: float = 0.05,
) -> EvaluationOutcome:
    """Grade numerical answers normalizing fractions, scientific notation, and SI units."""
    expected_val, inline_unit = parse_numeric_value(question.expected_answer)
    if expected_val is None:
        return EvaluationOutcome(
            is_correct=False,
            score_awarded=0.0,
            max_points=question.max_points,
            evaluation_method="deterministic_numerical",
            feedback="Question answer key could not be parsed numerically.",
        )

    student_val, student_unit = parse_numeric_value(submitted_answer)
    if student_val is None:
        return EvaluationOutcome(
            is_correct=False,
            score_awarded=0.0,
            max_points=question.max_points,
            evaluation_method="deterministic_numerical",
            feedback=(
                f"Could not parse '{submitted_answer}' as a numerical answer. "
                f"Expected {question.expected_answer} {question.expected_unit or ''}. "
                f"{question.explanation}"
            ).strip(),
        )

    expected_canon_unit, expected_factor = _normalize_unit(question.expected_unit or inline_unit)
    student_canon_unit, student_factor = _normalize_unit(student_unit)

    expected_si = expected_val * expected_factor
    student_si = student_val * student_factor

    # Exact magnitude + compatible unit (or no unit required).
    if expected_canon_unit is None:
        if math.isclose(student_val, expected_val, rel_tol=rel_tolerance, abs_tol=abs_tolerance):
            return EvaluationOutcome(
                is_correct=True,
                score_awarded=question.max_points,
                max_points=question.max_points,
                evaluation_method="deterministic_numerical",
                feedback=f"Correct! {question.explanation}",
            )
    elif student_canon_unit == expected_canon_unit:
        if math.isclose(student_si, expected_si, rel_tol=rel_tolerance, abs_tol=abs_tolerance):
            return EvaluationOutcome(
                is_correct=True,
                score_awarded=question.max_points,
                max_points=question.max_points,
                evaluation_method="deterministic_numerical",
                feedback=f"Correct value and unit! {question.explanation}",
            )
    elif math.isclose(student_val, expected_val, rel_tol=rel_tolerance, abs_tol=abs_tolerance):
        # Correct numeric magnitude, but unit missing or mismatched.
        partial = round(question.max_points * 0.7, 2)
        unit_issue = (
            f"missing unit (expected '{question.expected_unit}')"
            if student_canon_unit is None
            else f"unit '{student_unit}' does not match expected '{question.expected_unit}'"
        )
        return EvaluationOutcome(
            is_correct=False,
            score_awarded=partial,
            max_points=question.max_points,
            evaluation_method="deterministic_numerical",
            feedback=f"Numeric value is right, but partial credit awarded due to {unit_issue}. {question.explanation}",
        )

    return EvaluationOutcome(
        is_correct=False,
        score_awarded=0.0,
        max_points=question.max_points,
        evaluation_method="deterministic_numerical",
        feedback=(
            f"Incorrect. Expected {question.expected_answer} {question.expected_unit or ''}. "
            f"{question.explanation}"
        ).strip(),
    )


def clamp_rubric_evaluation(
    *,
    raw_score: float,
    max_points: float,
    feedback: str,
    provider_mode: str,
) -> EvaluationOutcome:
    """Validate and clamp LLM rubric score to [0.0, max_points] — never trust unchecked scores."""
    clamped = round(max(0.0, min(max_points, float(raw_score))), 2)
    is_correct = clamped >= max_points * 0.7
    safe_feedback = feedback.strip() or "Evaluated against the question marking rubric."
    return EvaluationOutcome(
        is_correct=is_correct,
        score_awarded=clamped,
        max_points=max_points,
        evaluation_method=f"ai_rubric_{provider_mode}",
        feedback=safe_feedback,
    )


def fallback_descriptive_evaluation(question: Question, submitted_answer: str) -> EvaluationOutcome:
    """Transparent deterministic keyword-overlap fallback when AI grading is unavailable."""
    expected_tokens = {
        w.lower() for w in re.findall(r"[a-zA-Z\u0900-\u097F]{4,}", question.expected_answer)
    }
    student_tokens = {w.lower() for w in re.findall(r"[a-zA-Z\u0900-\u097F]{4,}", submitted_answer)}
    if not expected_tokens:
        score = round(question.max_points * (0.5 if submitted_answer.strip() else 0.0), 2)
    else:
        overlap = len(expected_tokens & student_tokens) / max(1, min(len(expected_tokens), 8))
        score = round(min(question.max_points, question.max_points * overlap), 2)
    return EvaluationOutcome(
        is_correct=score >= question.max_points * 0.7,
        score_awarded=score,
        max_points=question.max_points,
        evaluation_method="deterministic_fallback",
        feedback=(
            "AI grader was unavailable; preliminary score computed via key-concept overlap. "
            f"Reference answer: {question.expected_answer}"
        ),
    )
