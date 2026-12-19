"""Canonical enumerations and evolving NEB curriculum configuration."""

from enum import StrEnum


class AcademicStream(StrEnum):
    GENERAL = "general"
    SCIENCE = "science"
    MANAGEMENT = "management"
    HUMANITIES = "humanities"
    EDUCATION = "education"
    LAW = "law"


class PreferredLanguage(StrEnum):
    ENGLISH = "en"
    NEPALI = "ne"
    ROMANIZED_NEPALI = "ne_roman"
    MIXED = "mixed"


class LearningLevel(StrEnum):
    BEGINNER = "beginner"
    INTERMEDIATE = "intermediate"
    ADVANCED = "advanced"


class TutoringMode(StrEnum):
    LEARN = "learn"
    SOLVE = "solve"


class DifficultyLevel(StrEnum):
    EASY = "easy"
    MEDIUM = "medium"
    HARD = "hard"


class QuestionType(StrEnum):
    MCQ = "mcq"
    SHORT_ANSWER = "short_answer"
    NUMERICAL = "numerical"
    CONCEPTUAL = "conceptual"
    EXAM_ORIENTED = "exam_oriented"


class ExamMode(StrEnum):
    PRACTICE = "practice"
    OLD_IS_GOLD_SPRINT = "old_is_gold_sprint"
    NEB_MINI_BOARD = "neb_mini_board"
    SEE_MODEL_SET = "see_model_set"


class PyqPatternFocus(StrEnum):
    MIXED = "mixed"
    DERIVATIONS_AND_LAWS = "derivations_and_laws"
    NUMERICAL_HEAVY = "numerical_heavy"
    CONCEPTUAL_TRAPS = "conceptual_traps"


class MasteryStatus(StrEnum):
    INSUFFICIENT_DATA = "insufficient_data"
    WEAK = "weak"
    DEVELOPING = "developing"
    PROFICIENT = "proficient"
    STRONG = "strong"


class RecommendationPriority(StrEnum):
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"


class RecommendationType(StrEnum):
    REVIEW_PREREQUISITE = "review_prerequisite"
    REVISE_CONCEPT = "revise_concept"
    PRACTICE_QUESTIONS = "practice_questions"
    REVISIT_LESSON = "revisit_lesson"
    ADJUST_DIFFICULTY = "adjust_difficulty"
    CHAPTER_ASSESSMENT = "chapter_assessment"


LANGUAGE_LABELS: dict[str, str] = {
    PreferredLanguage.ENGLISH: "English",
    PreferredLanguage.NEPALI: "Nepali (Devanagari script)",
    PreferredLanguage.ROMANIZED_NEPALI: "Romanized Nepali (Nepali written in Latin letters)",
    PreferredLanguage.MIXED: "Mixed Nepali-English (code-switched clearly for Nepali students)",
}
