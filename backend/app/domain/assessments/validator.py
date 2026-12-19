"""Strict validator ensuring AI-generated questions have valid structure and answer keys."""

from app.ai.interfaces.llm_provider import GeneratedQuestionDTO
from app.core.exceptions import AIProviderError

VALID_QUESTION_TYPES = {"mcq", "short_answer", "numerical", "conceptual", "exam_oriented"}
VALID_DIFFICULTIES = {"easy", "medium", "hard"}
EXPECTED_MCQ_LABELS = {"A", "B", "C", "D"}


def validate_generated_question(dto: GeneratedQuestionDTO) -> GeneratedQuestionDTO:
    """Reject malformed AI-generated questions before persisting them to the database."""
    if not dto.prompt or len(dto.prompt.strip()) < 5:
        raise AIProviderError("Generated question has an empty or too-short prompt.")
    if dto.question_type not in VALID_QUESTION_TYPES:
        raise AIProviderError(f"Unsupported generated question type: {dto.question_type}")
    if dto.difficulty not in VALID_DIFFICULTIES:
        raise AIProviderError(f"Unsupported generated difficulty: {dto.difficulty}")
    if not dto.expected_answer or not dto.expected_answer.strip():
        raise AIProviderError("Generated question is missing 'expected_answer'.")
    if not dto.explanation or not dto.explanation.strip():
        raise AIProviderError("Generated question is missing 'explanation'.")
    if dto.max_points <= 0:
        raise AIProviderError("Generated question must have positive 'max_points'.")

    if dto.question_type == "mcq":
        if len(dto.options) != 4:
            raise AIProviderError("MCQ must contain exactly 4 options (A, B, C, D).")
        labels = {opt.label.strip().upper() for opt in dto.options}
        if labels != EXPECTED_MCQ_LABELS:
            raise AIProviderError(
                "MCQ options must be uniquely labelled A, B, C, and D.",
                details={"received_labels": sorted(labels)},
            )
        texts = {opt.text.strip().lower() for opt in dto.options}
        if len(texts) != 4 or "" in texts:
            raise AIProviderError("MCQ options must have 4 distinct non-empty texts.")
        answer_key = dto.expected_answer.strip().upper()
        if answer_key not in EXPECTED_MCQ_LABELS:
            raise AIProviderError(
                "MCQ expected_answer must be one of A, B, C, or D.",
                details={"received_answer": dto.expected_answer},
            )

    if dto.question_type == "numerical":
        from app.domain.assessments.evaluators import parse_numeric_value

        parsed, _ = parse_numeric_value(dto.expected_answer)
        if parsed is None:
            raise AIProviderError(
                "Numerical question expected_answer must be parseable as a number.",
                details={"received_answer": dto.expected_answer},
            )

    return dto
