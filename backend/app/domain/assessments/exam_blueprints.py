"""Authentic NEB / SEE & 'Old is Gold' examination blueprints and grading utilities.

These blueprints encode the structural specification grid used in Nepal's National
Examination Board (NEB Grade 11–12) and SEE Science/Math papers:
- Group A: Objective Multiple Choice Questions (1 mark each)
- Group B: Short Answer / Multi-Part Derivation + Numerical Questions
- Group C: Long Answer / Structured Board-Style Application Questions

Note: Generated items mirror the *structure* and step-marking style of NEB / Old is Gold
question banks without fabricating fake historical exam years or copyrighted textbook text.
"""

from dataclasses import dataclass

from app.domain.curriculum.config import ExamMode


@dataclass(frozen=True, slots=True)
class ExamSectionSpec:
    group_code: str
    group_label: str
    title: str
    question_count: int
    marks_per_question: float
    question_type: str
    pattern_guidance: str

    @property
    def section_total_marks(self) -> float:
        return round(self.question_count * self.marks_per_question, 2)


@dataclass(frozen=True, slots=True)
class ExamBlueprint:
    mode: str
    name: str
    short_label: str
    badge: str
    description: str
    target_grades: str
    duration_minutes: int
    full_marks: float
    pass_marks: float
    pass_percentage: float
    sections: tuple[ExamSectionSpec, ...]

    @property
    def total_questions(self) -> int:
        return sum(section.question_count for section in self.sections)

    def expand_slots(self) -> list[dict]:
        """Expand section specs into ordered per-question generation slot dicts."""
        slots: list[dict] = []
        idx = 1
        for sec in self.sections:
            for item_num in range(1, sec.question_count + 1):
                slots.append(
                    {
                        "order_number": idx,
                        "section_group": sec.group_code,
                        "section_label": sec.group_label,
                        "question_type": sec.question_type,
                        "max_points": sec.marks_per_question,
                        "pattern_guidance": sec.pattern_guidance,
                        "default_pattern_tag": f"{self.badge} · {sec.group_code} ({sec.marks_per_question:g}m) · Q{item_num}",
                    }
                )
                idx += 1
        return slots


EXAM_BLUEPRINTS: dict[str, ExamBlueprint] = {
    ExamMode.OLD_IS_GOLD_SPRINT.value: ExamBlueprint(
        mode=ExamMode.OLD_IS_GOLD_SPRINT.value,
        name="Old is Gold High-Yield Drill",
        short_label="Old is Gold Drill",
        badge="Old is Gold",
        description=(
            "Fast 20-minute NEB Grade 11–12 sprint mirroring the classic Old is Gold structure: "
            "conceptual trap MCQs, multi-part 5-mark 'give reason + derivation/numerical' questions, "
            "and one 8-mark long structured question."
        ),
        target_grades="Grade 11–12 (NEB)",
        duration_minutes=20,
        full_marks=20.0,
        pass_marks=7.0,
        pass_percentage=35.0,
        sections=(
            ExamSectionSpec(
                group_code="Group A",
                group_label="Group A — Very Short (MCQ)",
                title="Multiple Choice Questions (1 mark each)",
                question_count=2,
                marks_per_question=1.0,
                question_type="mcq",
                pattern_guidance=(
                    "High-yield NEB conceptual or dimensional-analysis MCQ targeting a frequent "
                    "exam trap (units, sign conventions, proportionality, or limiting cases)."
                ),
            ),
            ExamSectionSpec(
                group_code="Group B",
                group_label="Group B — Short Answer (5 marks)",
                title="Multi-part Concept + Derivation/Numerical (5 marks each)",
                question_count=2,
                marks_per_question=5.0,
                question_type="short_answer",
                pattern_guidance=(
                    "Classic Old is Gold 5-mark two-part format: '(a) State/Explain/Give reason [2] "
                    "(b) Derive the relation OR solve a short numerical with SI units [3]'."
                ),
            ),
            ExamSectionSpec(
                group_code="Group C",
                group_label="Group C — Long Answer (8 marks)",
                title="Structured Board Question (8 marks)",
                question_count=1,
                marks_per_question=8.0,
                question_type="exam_oriented",
                pattern_guidance=(
                    "Signature NEB 8-mark three-part structure: '(a) State the core law/principle [2] "
                    "(b) Derive the governing formula step-by-step [3] (c) Solve an attached numerical "
                    "with given data, formula, substitution, and SI units [3]'."
                ),
            ),
        ),
    ),
    ExamMode.NEB_MINI_BOARD.value: ExamBlueprint(
        mode=ExamMode.NEB_MINI_BOARD.value,
        name="NEB Mini Board Paper (1/3 Scale)",
        short_label="NEB Mini Board",
        badge="NEB Grid",
        description=(
            "Scaled one-third simulation of the 75-mark NEB Science/Math board specification grid: "
            "7 Group A MCQs, 2 Group B 5-mark questions, and 1 Group C 8-mark long question."
        ),
        target_grades="Grade 11–12 (NEB)",
        duration_minutes=30,
        full_marks=25.0,
        pass_marks=8.75,
        pass_percentage=35.0,
        sections=(
            ExamSectionSpec(
                group_code="Group A",
                group_label="Group A — Objective MCQs",
                title="Multiple Choice Questions (1 mark each)",
                question_count=7,
                marks_per_question=1.0,
                question_type="mcq",
                pattern_guidance=(
                    "Mix of recall, SI unit/dimension check, proportionality reasoning, formula "
                    "identification, and one-step quick numerical MCQs matching the NEB specification grid."
                ),
            ),
            ExamSectionSpec(
                group_code="Group B",
                group_label="Group B — Short Answer (5 marks)",
                title="Concept + Derivation/Numerical (5 marks each)",
                question_count=2,
                marks_per_question=5.0,
                question_type="short_answer",
                pattern_guidance=(
                    "Multi-part 5-mark NEB board question combining '(a) conceptual reasoning or law "
                    "statement [2] (b) step-by-step derivation or numerical problem [3]'."
                ),
            ),
            ExamSectionSpec(
                group_code="Group C",
                group_label="Group C — Long Answer (8 marks)",
                title="Comprehensive Board Problem (8 marks)",
                question_count=1,
                marks_per_question=8.0,
                question_type="exam_oriented",
                pattern_guidance=(
                    "Full 8-mark NEB Group C pattern: '(a) Definition/law statement [2] "
                    "(b) Mathematical derivation with conditions [3] (c) Multi-step numerical "
                    "problem requiring SI unit conversion and final verification [3]'."
                ),
            ),
        ),
    ),
    ExamMode.SEE_MODEL_SET.value: ExamBlueprint(
        mode=ExamMode.SEE_MODEL_SET.value,
        name="SEE Model Paper Set",
        short_label="SEE Model Set",
        badge="SEE Model",
        description=(
            "Grade 10 SEE-style model paper featuring objective MCQs, crisp 2-mark reasoning "
            "questions ('give scientific reason' / define), and 4-mark application numericals."
        ),
        target_grades="Grade 9–10 (SEE)",
        duration_minutes=25,
        full_marks=20.0,
        pass_marks=7.0,
        pass_percentage=35.0,
        sections=(
            ExamSectionSpec(
                group_code="Group A",
                group_label="Group A — MCQs (1 mark)",
                title="Objective Questions (1 mark each)",
                question_count=4,
                marks_per_question=1.0,
                question_type="mcq",
                pattern_guidance=(
                    "Concise SEE-level MCQ covering definitions, SI units, instrument/law matching, "
                    "or everyday Nepali science applications."
                ),
            ),
            ExamSectionSpec(
                group_code="Group B",
                group_label="Group B — Short Answer (2 marks)",
                title="Give Reason & Short Concepts (2 marks each)",
                question_count=4,
                marks_per_question=2.0,
                question_type="short_answer",
                pattern_guidance=(
                    "Classic SEE 2-mark question: either 'Write two differences between...', "
                    "'Give scientific reason why...', or 'State the law and write its formula'."
                ),
            ),
            ExamSectionSpec(
                group_code="Group C",
                group_label="Group C — Long Application (4 marks)",
                title="Structured Application & Numerical (4 marks each)",
                question_count=2,
                marks_per_question=4.0,
                question_type="exam_oriented",
                pattern_guidance=(
                    "SEE 4-mark two-part format: '(a) Explain the principle or everyday application [2] "
                    "(b) Solve a numerical problem with given values, formula, and SI units [2]'."
                ),
            ),
        ),
    ),
}

SECTION_GROUP_ORDER: dict[str, int] = {"Group A": 1, "Group B": 2, "Group C": 3}

PYQ_PATTERN_LABELS: dict[str, str] = {
    "mixed": "Balanced Board Mix (concepts + derivations + numericals)",
    "derivations_and_laws": (
        "Derivations & Laws Heavy (emphasize formal statements, proofs, and step-by-step derivations)"
    ),
    "numerical_heavy": (
        "Numerical Heavy (emphasize unit conversions, given data, formula substitution, and SI units)"
    ),
    "conceptual_traps": (
        "Conceptual Traps & 'Give Reason' (emphasize classic Nepal board misconceptions and reasoning)"
    ),
}


def get_exam_blueprint(mode: str | None) -> ExamBlueprint | None:
    if not mode or mode == ExamMode.PRACTICE.value:
        return None
    return EXAM_BLUEPRINTS.get(mode)


def list_exam_blueprints() -> list[ExamBlueprint]:
    return list(EXAM_BLUEPRINTS.values())


def compute_neb_grade(percentage: float) -> tuple[str, float, str]:
    """Map percentage score to official Nepal NEB letter grading (35% NG threshold)."""
    if percentage >= 90.0:
        return ("A+", 4.0, "Outstanding")
    if percentage >= 80.0:
        return ("A", 3.6, "Excellent")
    if percentage >= 70.0:
        return ("B+", 3.2, "Very Good")
    if percentage >= 60.0:
        return ("B", 2.8, "Good")
    if percentage >= 50.0:
        return ("C+", 2.4, "Satisfactory")
    if percentage >= 40.0:
        return ("C", 2.0, "Acceptable")
    if percentage >= 35.0:
        return ("D", 1.6, "Basic")
    return ("NG", 0.0, "Not Graded (Below 35%)")
