"""Deterministic mock LLM provider clearly labelled for local dev, testing, and offline demos."""

import hashlib
import io
import math
import re

from PIL import Image, ImageStat

from app.ai.interfaces.llm_provider import (
    DescriptiveEvaluationRequest,
    DescriptiveEvaluationResult,
    GeneratedOptionDTO,
    GeneratedQuestionDTO,
    ImageAnalysisResult,
    LLMProvider,
    ProviderMode,
    QuestionGenerationRequest,
    TutorGenerationResult,
    TutorPromptRequest,
)
from app.domain.curriculum.config import TutoringMode

_WORD_RE = re.compile(r"[a-zA-Z0-9\u0900-\u097F]+")
_EMBEDDING_DIM = 128

_STOPWORDS = {
    "the",
    "and",
    "for",
    "with",
    "that",
    "this",
    "from",
    "what",
    "when",
    "where",
    "which",
    "how",
    "why",
    "who",
    "are",
    "was",
    "were",
    "have",
    "has",
    "had",
    "into",
    "about",
    "your",
    "can",
    "will",
    "would",
    "could",
    "should",
    "does",
    "did",
    "explain",
    "tell",
    "give",
    "me",
    "please",
    "help",
    "understand",
    "is",
    "in",
    "of",
    "to",
    "a",
    "an",
    "on",
    "at",
    "by",
    "or",
}


def compute_deterministic_embedding(text: str, dim: int = _EMBEDDING_DIM) -> list[float]:
    """Build a normalized bag-of-tokens hash vector for offline RAG retrieval tests."""
    vec = [0.0] * dim
    tokens = [
        t.lower() for t in _WORD_RE.findall(text) if len(t) > 1 and t.lower() not in _STOPWORDS
    ]
    if not tokens:
        tokens = [t.lower() for t in _WORD_RE.findall(text)] or ["empty"]

    for token in tokens:
        digest = hashlib.sha256(token.encode("utf-8")).digest()
        idx = int.from_bytes(digest[:2], "big") % dim
        sign = 1.0 if digest[2] % 2 == 0 else -1.0
        weight = 1.0 + (0.25 if len(token) >= 5 else 0.0)
        vec[idx] += sign * weight

    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [round(v / norm, 6) for v in vec]


def _extract_concepts(text: str) -> list[str]:
    low = text.lower()
    concepts: list[str] = []
    checks = [
        ("newton", "Newton's Laws of Motion"),
        ("second law", "Force and Acceleration (F = ma)"),
        ("force", "Net Force & Dynamics"),
        ("momentum", "Linear Momentum"),
        ("kinematics", "Kinematics & Equations of Motion"),
        ("velocity", "Velocity and Acceleration"),
        ("energy", "Work, Energy, and Power"),
        ("gravity", "Gravitation"),
        ("gravitation", "Gravitation"),
        ("integration", "Integration"),
        ("integral", "Integration"),
        ("differentiation", "Differentiation"),
        ("derivative", "Derivatives"),
        ("trigonometry", "Trigonometry"),
        ("algebra", "Algebra"),
    ]
    for needle, label in checks:
        if needle in low and label not in concepts:
            concepts.append(label)
    return concepts or ["Core Concept"]


class MockLLMProvider(LLMProvider):
    """Clearly labelled mock AI provider for offline development, testing, and hackathon demos."""

    @property
    def provider_mode(self) -> ProviderMode:
        return "mock"

    @property
    def embedding_model_name(self) -> str:
        return "mock-hash-embedding-128d"

    async def generate_tutor_response(self, request: TutorPromptRequest) -> TutorGenerationResult:
        ctx = request.student_context
        q_low = request.question.lower()
        concepts = _extract_concepts(request.question)
        is_newton = "newton" in q_low or "f = ma" in q_low or "second law" in q_low
        has_grounding = bool(request.retrieved_chunks)
        source_note = (
            f" (Reference used: {request.retrieved_chunks[0].document_title})"
            if has_grounding
            else " (General explanation — no verified curriculum reference matched)"
        )

        if request.mode == TutoringMode.LEARN:
            guiding = (
                "If you push a lighter scooter and a heavier microbus with the exact same force, "
                "which one accelerates faster — and why?"
                if is_newton
                else f"In your own words, what is the main quantity changing in this Grade {ctx.grade_number} problem?"
            )
            hints = (
                [
                    "Think about momentum p = m*v and how quickly it changes when you apply a push.",
                    "Acceleration depends on both net force (F_net) and mass (m): a = F_net / m.",
                ]
                if is_newton
                else [
                    "List the given quantities with SI units first.",
                    "Identify which law or formula links what is given to what is asked.",
                ]
            )
            if request.language == "ne":
                answer = (
                    f"[MOCK MODE - offline demo] नमस्ते {ctx.display_name}! कक्षा {ctx.grade_number} "
                    f"({ctx.stream}) स्तरमा यस अवधारणालाई चरणबद्ध रूपमा बुझौं।\n\n"
                    f"१. मुख्य विचार: {'न्युटनको दोस्रो नियमअनुसार वस्तुमा लाग्ने परिणामी बल (F_net) संवेग परिवर्तनको दरसँग समानुपातिक हुन्छ: F_net = dp/dt = m·a (जब द्रव्यमान स्थिर हुन्छ)।' if is_newton else 'पहिले दिइएका मानहरू र मुख्य भौतिक/गणितीय सम्बन्ध पहिचान गरौं।'}\n"
                    "२. नेपाली दैनिक उदाहरण: काठमाडौंको सडकमा एउटै बलले खाली साइकल र भारी ठेलागाडा धकेल्दा हल्का वस्तु छिटो गतिशील हुन्छ।\n"
                    f"३. संकेत: पहिले F = ma सम्बन्धबाट त्वरण (a) र बल (F) बीचको सम्बन्ध सोचौं।{source_note}\n\n"
                    f"तपाईंको लागि प्रश्न: {guiding}"
                )
            elif request.language == "ne_roman":
                answer = (
                    f"[MOCK MODE - offline demo] Namaste {ctx.display_name}! Grade {ctx.grade_number} "
                    "level ma yo concept step-by-step bujhaum.\n\n"
                    f"1. Core idea: {'Newton ko second law anusaar net force (F_net) rate of change of momentum sanga proportional hunchha: F_net = dp/dt = m*a (constant mass ma).' if is_newton else 'Pahila given values ra main formula identify garaum.'}\n"
                    "2. Everyday example: Prithvi Highway ma empty jeep ra loaded bus lai same force le push garda empty jeep ko acceleration dherai hunchha.\n"
                    f"3. Hint: a = F_net / m ma mass (m) denominator ma hunchha.{source_note}\n\n"
                    f"Guiding question: {guiding}"
                )
            elif request.language == "mixed":
                answer = (
                    f"[MOCK MODE - offline demo] Namaste {ctx.display_name}! Grade {ctx.grade_number} "
                    "ko hisab le yo concept sajilo sanga bujhaum:\n\n"
                    f"1. Core law: {'Net force equals rate of change of momentum: F_net = dp/dt, ani mass constant bhaye F_net = m*a.' if is_newton else 'Pahila core definition ani formula heraum.'}\n"
                    "2. Nepali example: Kathmandu ma same force lagayera bicycle vs loaded truck dhakalda, bicycle ko acceleration dherai hunchha because mass kam hunchha.\n"
                    f"3. Next step: SI units check garna nabirsanu (force in N, mass in kg, acceleration in m/s^2).{source_note}\n\n"
                    f"Sochera bhana: {guiding}"
                )
            else:
                if is_newton:
                    answer = (
                        f"[MOCK MODE - offline demo] Hi {ctx.display_name}, let's build intuition for "
                        f"Newton's Second Law at the Grade {ctx.grade_number} ({ctx.stream}) level.\n\n"
                        "Step 1 — Start with momentum: Momentum is `p = m * v` (mass times velocity). "
                        "A heavier bus or a faster bus is harder to stop.\n"
                        "Step 2 — Connect force to change in momentum: A net external force causes momentum "
                        "to change over time: `F_net = dp/dt`. When mass is constant, this simplifies to "
                        "`F_net = m * a`.\n"
                        "Step 3 — Everyday Nepali example: Pushing an empty tempo vs. a fully loaded bus on "
                        "the Ring Road with the same force produces a much larger acceleration on the empty "
                        f"tempo because mass is smaller.{source_note}\n\n"
                        f"Guiding question: {guiding}"
                    )
                else:
                    answer = (
                        f"[MOCK MODE - offline demo] Hi {ctx.display_name}, let's work through "
                        f"'{request.question[:120]}' step by step for Grade {ctx.grade_number} "
                        f"({ctx.stream}).\n\n"
                        "Step 1 — Identify what is given and what the question asks.\n"
                        "Step 2 — Recall the core principle connecting those quantities.\n"
                        f"Step 3 — Try setting up the first equation before computing the number.{source_note}\n\n"
                        f"Guiding question: {guiding}"
                    )

            misunderstanding = (
                "Remember to use the NET (resultant) force, not just a single applied force."
                if "friction" in q_low or "same force" in q_low
                else None
            )
            return TutorGenerationResult(
                answer=answer,
                detected_concepts=concepts,
                guiding_question=guiding,
                hints=hints,
                possible_misunderstanding=misunderstanding,
                common_mistakes=[
                    "Forgetting to subtract opposing friction before applying F = ma."
                ],
                model_name="mock-tutor-v1",
                provider_mode="mock",
            )

        # SOLVE MODE
        if is_newton:
            answer = (
                f"[MOCK MODE - offline demo] Structured Solution (Grade {ctx.grade_number} {ctx.stream})\n\n"
                "1. Problem Identification: Apply Newton's Second Law of Motion to relate net force, mass, and acceleration.\n"
                "2. Concept & Formula:\n"
                "   - General form: `F_net = dp/dt`\n"
                "   - Constant mass form: `F_net = m * a` (SI units: `F` in N, `m` in kg, `a` in m/s^2)\n"
                "3. Worked Example Derivation:\n"
                "   - Suppose `m = 4 kg` and `a = 3 m/s^2`.\n"
                "   - Substitute: `F_net = 4 kg * 3 m/s^2 = 12 N`.\n"
                "4. Final Answer: `F_net = 12 N` (in the direction of acceleration).\n"
                "5. Verification: `a = F_net / m = 12 / 4 = 3 m/s^2` (matches given acceleration; `1 N = 1 kg*m/s^2`).\n"
                "6. Common Mistakes:\n"
                "   - Using grams or cm/s^2 without converting to SI units (kg, m/s^2).\n"
                f"   - Ignoring friction or opposing forces when computing net force.{source_note}"
            )
        else:
            answer = (
                f"[MOCK MODE - offline demo] Structured Solution (Grade {ctx.grade_number} {ctx.stream})\n\n"
                f"1. Problem Identification: Solve `{request.question[:160]}`.\n"
                "2. Concept & Formula: State the governing law/formula in SI units.\n"
                "3. Step-by-Step Calculation: Substitute known values carefully and simplify intermediate terms.\n"
                "4. Final Answer: Present the verified numerical/symbolic value with correct units.\n"
                "5. Verification: Check dimensional consistency and reasonableness of magnitude.\n"
                f"6. Common Mistakes: Dropping negative signs or mixing non-SI units.{source_note}"
            )
        return TutorGenerationResult(
            answer=answer,
            detected_concepts=concepts,
            guiding_question=None,
            hints=[],
            possible_misunderstanding=None,
            common_mistakes=[
                "Mixing non-SI units (e.g., g instead of kg) in calculations.",
                "Using a single applied force instead of net resultant force.",
            ],
            model_name="mock-tutor-v1",
            provider_mode="mock",
        )

    async def analyze_academic_image(
        self,
        *,
        image_bytes: bytes,
        mime_type: str,
        user_note: str | None,
        student_context,
    ) -> ImageAnalysisResult:
        # Detect nearly uniform/blank images deterministically so tests & demos can verify
        # unreadable-image handling without hallucinating a problem statement.
        with Image.open(io.BytesIO(image_bytes)) as img:
            gray = img.convert("L")
            stat = ImageStat.Stat(gray)
            stddev = stat.stddev[0] if stat.stddev else 0.0

        if stddev < 2.0 and not user_note:
            return ImageAnalysisResult(
                is_readable=False,
                clarity_issue=(
                    "The uploaded image appears blank or lacks visible text contrast. "
                    "Please upload a clearer, well-lit photo of the question."
                ),
                extracted_question=None,
                detected_subject=None,
                detected_concepts=[],
                provider_mode="mock",
            )

        extracted = (
            user_note.strip()
            if user_note and user_note.strip()
            else "A 5 kg block is pushed with a net force of 20 N on a frictionless surface. Find its acceleration using Newton's second law."
        )
        return ImageAnalysisResult(
            is_readable=True,
            clarity_issue=None,
            extracted_question=f"[MOCK OCR] {extracted}",
            detected_subject=student_context.active_subject or "Physics",
            detected_concepts=_extract_concepts(extracted),
            provider_mode="mock",
        )

    async def generate_questions(
        self, request: QuestionGenerationRequest
    ) -> list[GeneratedQuestionDTO]:
        topic_label = request.topic_title or request.chapter_title or request.subject_name
        low_subj = f"{request.subject_name} {topic_label}".lower()
        is_math = any(
            k in low_subj
            for k in ("math", "calculus", "integrat", "differentiat", "algebra", "trig")
        )

        bank: list[GeneratedQuestionDTO]
        if is_math:
            bank = [
                GeneratedQuestionDTO(
                    question_type="mcq",
                    difficulty=request.difficulty,
                    prompt="Evaluate the indefinite integral ∫ 2x dx.",
                    topic_name=topic_label,
                    options=[
                        GeneratedOptionDTO("A", "x^2 + C"),
                        GeneratedOptionDTO("B", "2x^2 + C"),
                        GeneratedOptionDTO("C", "x + C"),
                        GeneratedOptionDTO("D", "2 + C"),
                    ],
                    expected_answer="A",
                    explanation="Using the power rule ∫ x^n dx = x^(n+1)/(n+1) + C, ∫ 2x dx = 2*(x^2/2) + C = x^2 + C.",
                    max_points=1.0,
                    misconception_tag="power_rule_constant_factor",
                ),
                GeneratedQuestionDTO(
                    question_type="numerical",
                    difficulty=request.difficulty,
                    prompt="Find the derivative of f(x) = 3x^2 at x = 2.",
                    topic_name=topic_label,
                    given_values={"f(x)": "3x^2", "x": 2},
                    expected_answer="12",
                    expected_unit=None,
                    explanation="f'(x) = 6x. Substituting x = 2 gives f'(2) = 12.",
                    max_points=2.0,
                    misconception_tag="derivative_evaluation_error",
                ),
                GeneratedQuestionDTO(
                    question_type="short_answer",
                    difficulty=request.difficulty,
                    prompt="Explain the role of the constant of integration '+ C' in an indefinite integral.",
                    topic_name=topic_label,
                    expected_answer="The derivative of any constant is zero, so adding C represents the whole family of antiderivatives.",
                    explanation="Because d/dx(C) = 0, different constants yield the same derivative.",
                    marking_rubric=[
                        {
                            "criterion": "Derivative of constant is zero",
                            "points": 1.0,
                            "keywords": ["constant", "zero", "derivative"],
                        },
                        {
                            "criterion": "Represents family of antiderivatives",
                            "points": 1.0,
                            "keywords": ["family", "antiderivative", "unique"],
                        },
                    ],
                    max_points=2.0,
                    misconception_tag="missing_constant_of_integration",
                ),
            ]
        else:
            bank = [
                GeneratedQuestionDTO(
                    question_type="mcq",
                    difficulty=request.difficulty,
                    prompt="According to Newton's second law of motion, for a body of constant mass, net force equals:",
                    topic_name=topic_label,
                    options=[
                        GeneratedOptionDTO("A", "mass × acceleration"),
                        GeneratedOptionDTO("B", "mass × velocity"),
                        GeneratedOptionDTO("C", "mass / acceleration"),
                        GeneratedOptionDTO("D", "velocity / time"),
                    ],
                    expected_answer="A",
                    explanation="Since F_net = dp/dt and p = mv, for constant mass F_net = m * (dv/dt) = m * a.",
                    max_points=1.0,
                    misconception_tag="force_momentum_confusion",
                ),
                GeneratedQuestionDTO(
                    question_type="numerical",
                    difficulty=request.difficulty,
                    prompt="A 4 kg block experiences a net force of 12 N. Calculate its acceleration in m/s^2.",
                    topic_name=topic_label,
                    given_values={"mass_kg": 4, "net_force_N": 12},
                    expected_answer="3",
                    expected_unit="m/s^2",
                    explanation="From F_net = m * a, a = F_net / m = 12 N / 4 kg = 3 m/s^2.",
                    max_points=2.0,
                    misconception_tag="f_ma_rearrangement_error",
                ),
                GeneratedQuestionDTO(
                    question_type="mcq",
                    difficulty=request.difficulty,
                    prompt="If the net force acting on a moving body is doubled while its mass stays constant, its acceleration:",
                    topic_name=topic_label,
                    options=[
                        GeneratedOptionDTO("A", "halves"),
                        GeneratedOptionDTO("B", "remains the same"),
                        GeneratedOptionDTO("C", "doubles"),
                        GeneratedOptionDTO("D", "becomes four times"),
                    ],
                    expected_answer="C",
                    explanation="Because a = F_net / m, acceleration is directly proportional to net force at constant mass.",
                    max_points=1.0,
                    misconception_tag="proportionality_error",
                ),
                GeneratedQuestionDTO(
                    question_type="numerical",
                    difficulty=request.difficulty,
                    prompt="What net force (in N) is needed to accelerate a 2 kg trolley at 5 m/s^2?",
                    topic_name=topic_label,
                    given_values={"mass_kg": 2, "acceleration_m_s2": 5},
                    expected_answer="10",
                    expected_unit="N",
                    explanation="F_net = m * a = 2 kg * 5 m/s^2 = 10 N.",
                    max_points=2.0,
                    misconception_tag="si_unit_error",
                ),
                GeneratedQuestionDTO(
                    question_type="short_answer",
                    difficulty=request.difficulty,
                    prompt="State Newton's second law of motion in terms of momentum and explain why SI units matter.",
                    topic_name=topic_label,
                    expected_answer="The rate of change of linear momentum of a body is directly proportional to the applied net force and occurs in the direction of the force (F_net = dp/dt). Using SI units (kg, m, s) ensures force is consistently measured in Newtons.",
                    explanation="Momentum formulation works even when mass changes, and SI units keep the proportionality constant equal to 1.",
                    marking_rubric=[
                        {
                            "criterion": "Mentions rate of change of momentum",
                            "points": 1.0,
                            "keywords": ["momentum", "rate", "change"],
                        },
                        {
                            "criterion": "States direction / net force and SI units",
                            "points": 1.0,
                            "keywords": ["force", "newton", "si"],
                        },
                    ],
                    max_points=2.0,
                    misconception_tag="incomplete_law_statement",
                ),
            ]

        allowed = {qt.lower() for qt in request.question_types} if request.question_types else set()
        filtered = [q for q in bank if not allowed or q.question_type in allowed]
        if not filtered:
            filtered = bank

        selected: list[GeneratedQuestionDTO] = []
        for idx in range(request.question_count):
            base = filtered[idx % len(filtered)]
            suffix = f" (Set {idx + 1})" if idx >= len(filtered) else ""
            selected.append(
                GeneratedQuestionDTO(
                    question_type=base.question_type,
                    difficulty=request.difficulty,
                    prompt=f"{base.prompt}{suffix}",
                    topic_name=base.topic_name,
                    expected_answer=base.expected_answer,
                    explanation=base.explanation,
                    options=base.options,
                    given_values=base.given_values,
                    expected_unit=base.expected_unit,
                    marking_rubric=base.marking_rubric,
                    max_points=base.max_points,
                    misconception_tag=base.misconception_tag,
                )
            )
        return selected

    async def evaluate_descriptive_answer(
        self, request: DescriptiveEvaluationRequest
    ) -> DescriptiveEvaluationResult:
        student_low = request.student_answer.lower()
        rubric = request.marking_rubric or [
            {
                "criterion": "Key concept coverage",
                "points": request.max_points,
                "keywords": [
                    w for w in _WORD_RE.findall(request.expected_answer.lower()) if len(w) >= 4
                ][:6],
            }
        ]
        total_points = 0.0
        breakdown: list[dict] = []

        for item in rubric:
            criterion = str(item.get("criterion", "Criterion"))
            max_pts = float(item.get("points", 1.0))
            keywords = [str(k).lower() for k in item.get("keywords", []) if str(k).strip()]
            if not keywords:
                awarded = max_pts * (0.5 if len(student_low.strip()) >= 12 else 0.0)
                comment = "Checked answer completeness (mock rubric evaluator)."
            else:
                matched = [k for k in keywords if k in student_low]
                ratio = len(matched) / len(keywords)
                awarded = round(max_pts * min(1.0, ratio * 1.25), 2)
                comment = (
                    f"Matched key terms: {', '.join(matched)}."
                    if matched
                    else f"Missing expected concepts such as: {', '.join(keywords[:3])}."
                )
            total_points += awarded
            breakdown.append(
                {
                    "criterion": criterion,
                    "awarded": round(min(max_pts, awarded), 2),
                    "max_points": max_pts,
                    "comment": comment,
                }
            )

        clamped = round(max(0.0, min(request.max_points, total_points)), 2)
        feedback = (
            f"[MOCK GRADER] Awarded {clamped}/{request.max_points} based on rubric keyword coverage. "
            + (
                "Good explanation of core ideas."
                if clamped >= request.max_points * 0.7
                else "Review the model answer to include missing terms."
            )
        )
        return DescriptiveEvaluationResult(
            score_awarded=clamped,
            feedback=feedback,
            rubric_breakdown=breakdown,
            provider_mode="mock",
        )

    async def embed_texts(self, texts: list[str]) -> list[list[float]]:
        return [compute_deterministic_embedding(t) for t in texts]
