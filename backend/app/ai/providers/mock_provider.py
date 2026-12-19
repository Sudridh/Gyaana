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
    WorkCheckResult,
    WorkCheckStepMarkDTO,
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
            visual_q = concepts[0] if concepts and concepts[0] != "Core Concept" else None
            return TutorGenerationResult(
                answer=answer,
                detected_concepts=concepts,
                guiding_question=guiding,
                hints=hints,
                possible_misunderstanding=misunderstanding,
                common_mistakes=[
                    "Forgetting to subtract opposing friction before applying F = ma."
                ],
                visual_query=visual_q,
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
        visual_q = concepts[0] if concepts and concepts[0] != "Core Concept" else None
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
            visual_query=visual_q,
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

    async def grade_handwritten_work(
        self,
        *,
        image_bytes: bytes,
        mime_type: str,
        user_note: str | None,
        mode: str,
        language: str,
        max_marks: float,
        student_context,
    ) -> WorkCheckResult:
        with Image.open(io.BytesIO(image_bytes)) as img:
            gray = img.convert("L")
            stat = ImageStat.Stat(gray)
            stddev = stat.stddev[0] if stat.stddev else 0.0

        if stddev < 2.0 and not user_note:
            return WorkCheckResult(
                is_readable=False,
                clarity_issue=(
                    "The uploaded notebook photo appears blank or lacks visible writing contrast. "
                    "Please take a clearer photo of your rough work in good lighting."
                ),
                max_marks=max_marks,
                provider_mode="mock",
            )

        scale = max_marks / 4.0

        def _half(val: float) -> float:
            return round(val * 2.0) / 2.0

        s1_max = _half(1.0 * scale)
        s2_max = _half(1.0 * scale)
        s3_max = _half(1.0 * scale)
        s4_max = max(0.5, round((max_marks - (s1_max + s2_max + s3_max)) * 2.0) / 2.0)

        step_marks = [
            WorkCheckStepMarkDTO(
                step_label="Given & SI Units",
                awarded=_half(s1_max * 0.5),
                max_marks=s1_max,
                status="partial",
                comment="Mass is listed correctly, but 500 g must be converted to 0.5 kg before substituting.",
            ),
            WorkCheckStepMarkDTO(
                step_label="Formula / Principle",
                awarded=s2_max,
                max_marks=s2_max,
                status="full",
                comment="Correctly stated Newton's second law: F = m * a.",
            ),
            WorkCheckStepMarkDTO(
                step_label="Substitution & Working",
                awarded=min(s3_max, _half(s3_max * 0.5)),
                max_marks=s3_max,
                status="partial",
                comment="Rearranged correctly for acceleration, but used non-SI mass (500 instead of 0.5).",
            ),
            WorkCheckStepMarkDTO(
                step_label="Final Answer & Unit",
                awarded=0.0,
                max_marks=s4_max,
                status="zero",
                comment="Final numerical value is off by a factor of 1000 because of the gram-to-kg slip.",
            ),
        ]
        total_awarded = sum(s.awarded for s in step_marks)
        question_text = (
            user_note.strip()
            if user_note and user_note.strip()
            else "A 500 g block is pushed with a net force of 10 N. Find its acceleration."
        )
        guiding = "What do you get when you convert $500\\text{ g}$ into kilograms and re-calculate $a = \\frac{F}{m}$?"

        if language == "ne":
            answer = (
                "[MOCK MODE] राम्रो प्रयास! तपाईंले सूत्र $F = ma$ सही छान्नुभएको छ र त्यसलाई "
                "$a = F/m$ मा सही रूपमा मिलाउनुभएको छ।\n\n"
                "तर **चरण ३** मा द्रव्यमान $500\\text{ g}$ लाई SI एकाइ $\\text{kg}$ ($0.5\\text{ kg}$) मा "
                "रूपान्तरण नगरी सिधै राख्नुभएको छ।\n\n"
                + (
                    "सही द्रव्यमान $m = 0.5\\text{ kg}$ राखेर आफैं पुनः गणना गर्ने प्रयास गर्नुहोस्।"
                    if mode == "learn"
                    else "$$m = \\frac{500}{1000} = 0.5\\text{ kg}$$\n\n"
                    "$$a = \\frac{F}{m} = \\frac{10}{0.5} = 20\\text{ m/s}^2$$\n\n"
                    "**Final Answer:** $a = 20\\text{ m/s}^2$\n\n"
                    "**Verification:** $F = m \\cdot a = 0.5 \\times 20 = 10\\text{ N}$ ✓"
                )
            )
        elif language == "ne_roman":
            answer = (
                "[MOCK MODE] Ramro prayas! Tapaile formula $F = ma$ sahi choose garnu bhayo ra "
                "$a = F/m$ ma thik rearrange garnu bhayo.\n\n"
                "Tara **Line 3** ma mass $500\\text{ g}$ lai SI unit $\\text{kg}$ ($0.5\\text{ kg}$) ma "
                "convert nagari sidhai substitute garnu bhayo.\n\n"
                + (
                    "Aba $m = 0.5\\text{ kg}$ rakhera afai calculate garera hernuहोस्!"
                    if mode == "learn"
                    else "$$m = 0.5\\text{ kg}$$\n\n$$a = \\frac{10}{0.5} = 20\\text{ m/s}^2$$\n\n"
                    "**Final Answer:** $a = 20\\text{ m/s}^2$\n\n"
                    "**Verification:** $0.5 \\times 20 = 10\\text{ N}$ ✓"
                )
            )
        elif language == "mixed":
            answer = (
                "[MOCK MODE] Good attempt! तपाईंले formula $F = ma$ सही use गर्नुभएको छ।\n\n"
                "तर **Line 3** मा $500\\text{ g}$ लाई SI unit $\\text{kg}$ ($0.5\\text{ kg}$) मा convert गर्न छुट्यो।\n\n"
                + (
                    "Hint: Convert grams to kg first, then plug into $a = F/m$."
                    if mode == "learn"
                    else "$$a = \\frac{10\\text{ N}}{0.5\\text{ kg}} = 20\\text{ m/s}^2$$\n\n"
                    "**Final Answer:** $a = 20\\text{ m/s}^2$\n\n"
                    "**Verification:** $F = 0.5 \\times 20 = 10\\text{ N}$ ✓"
                )
            )
        else:
            answer = (
                "[MOCK MODE] Great effort! You picked the right law ($F = ma$) and rearranged it cleanly.\n\n"
                "The slip happened on **Line 3**: mass was substituted in grams ($500\\text{ g}$) instead of SI kilograms ($0.5\\text{ kg}$), which throws off the final answer by a factor of 1000.\n\n"
                + (
                    "### Next Step\nConvert $500\\text{ g}$ to $\\text{kg}$ first, then divide $10\\text{ N}$ by that mass to get the corrected acceleration!"
                    if mode == "learn"
                    else "### Corrected Steps\n"
                    "$$m = 500\\text{ g} = 0.5\\text{ kg}$$\n\n"
                    "$$a = \\frac{F}{m} = \\frac{10\\text{ N}}{0.5\\text{ kg}} = 20\\text{ m/s}^2$$\n\n"
                    "**Final Answer:** $a = 20\\text{ m/s}^2$\n\n"
                    "**Verification:** $F = m \\cdot a = 0.5 \\times 20 = 10\\text{ N}$ ✓"
                )
            )

        return WorkCheckResult(
            is_readable=True,
            clarity_issue=None,
            extracted_question=f"[MOCK CHECK] {question_text}",
            student_attempt_summary="Student wrote F = ma, rearranged to a = F/m, and substituted m = 500 g directly.",
            detected_subject=student_context.active_subject or "Physics",
            detected_concepts=_extract_concepts(question_text),
            verdict="partially_correct",
            score_awarded=total_awarded,
            max_marks=max_marks,
            first_error_line="Line 3: Substituted mass in grams (500 g) instead of converting to SI kilograms (0.5 kg).",
            error_type="SI Unit Conversion",
            step_marks=step_marks,
            what_you_did_right=[
                "Identified Newton's second law (F = ma) correctly.",
                "Rearranged the formula properly to solve for acceleration (a = F/m).",
            ],
            answer=answer,
            guiding_question=guiding if mode == "learn" else None,
            hints=[
                "Always convert g → kg, cm → m, and min → s before substituting into SI formulas."
            ],
            common_mistakes=[
                "Substituting mass in grams instead of kilograms in F = ma."
            ],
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
        is_chem = any(
            k in low_subj
            for k in ("chem", "stoich", "mole", "atomic", "bond", "equilib", "acid", "ph")
        )
        is_see = request.grade_number <= 10 or "see" in low_subj

        if request.section_slots:
            return self._generate_exam_slot_questions(
                request=request,
                topic_label=topic_label,
                is_math=is_math,
                is_chem=is_chem,
                is_see=is_see,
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
        elif is_chem:
            bank = [
                GeneratedQuestionDTO(
                    question_type="mcq",
                    difficulty=request.difficulty,
                    prompt="Which of the following represents the molar volume of an ideal gas at STP?",
                    topic_name=topic_label,
                    options=[
                        GeneratedOptionDTO("A", "22.4 L/mol"),
                        GeneratedOptionDTO("B", "11.2 L/mol"),
                        GeneratedOptionDTO("C", "24.8 L/mol"),
                        GeneratedOptionDTO("D", "1.0 L/mol"),
                    ],
                    expected_answer="A",
                    explanation="At STP (273.15 K, 1 atm), 1 mole of any ideal gas occupies 22.4 L.",
                    max_points=1.0,
                    misconception_tag="stp_molar_volume_error",
                ),
                GeneratedQuestionDTO(
                    question_type="numerical",
                    difficulty=request.difficulty,
                    prompt="How many moles are present in 100 g of CaCO3 (molar mass = 100 g/mol)?",
                    topic_name=topic_label,
                    given_values={"mass_g": 100, "molar_mass_g_mol": 100},
                    expected_answer="1",
                    expected_unit="mol",
                    explanation="n = m / M = 100 / 100 = 1 mol.",
                    max_points=2.0,
                    misconception_tag="mole_conversion_error",
                ),
                GeneratedQuestionDTO(
                    question_type="short_answer",
                    difficulty=request.difficulty,
                    prompt="State Le Chatelier's principle and explain what happens if a catalyst is added to an equilibrium mixture.",
                    topic_name=topic_label,
                    expected_answer="When a system at equilibrium is disturbed, it shifts to counteract the disturbance. A catalyst speeds up forward and reverse rates equally without shifting equilibrium position.",
                    explanation="A catalyst lowers activation energy for both directions equally.",
                    marking_rubric=[
                        {
                            "criterion": "States Le Chatelier's principle",
                            "points": 1.0,
                            "keywords": ["equilibrium", "disturb", "shift", "counteract"],
                        },
                        {
                            "criterion": "Explains catalyst has no shift effect",
                            "points": 1.0,
                            "keywords": ["catalyst", "rate", "equal", "shift"],
                        },
                    ],
                    max_points=2.0,
                    misconception_tag="catalyst_equilibrium_confusion",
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

    def _generate_exam_slot_questions(
        self,
        *,
        request: QuestionGenerationRequest,
        topic_label: str,
        is_math: bool,
        is_chem: bool,
        is_see: bool,
    ) -> list[GeneratedQuestionDTO]:
        """Generate structured Group A/B/C NEB or SEE mock exam questions matching exact slot marks."""
        if is_math:
            mcq_pool = [
                ("The derivative of f(x) = x^3 with respect to x is:", [("A", "3x^2"), ("B", "x^2"), ("C", "3x"), ("D", "x^4/4")], "A", "Power rule: d/dx(x^n) = n x^(n-1)."),
                ("Which term must always be added to an indefinite integral?", [("A", "Constant of integration (+C)"), ("B", "Zero"), ("C", "dx"), ("D", "Derivative")], "A", "Since d/dx(C) = 0, indefinite integrals represent a family of functions."),
                ("The discriminant of ax^2 + bx + c = 0 is:", [("A", "b^2 - 4ac"), ("B", "b^2 + 4ac"), ("C", "4ac - b^2"), ("D", "b - 4ac")], "A", "Δ = b^2 - 4ac determines the nature of quadratic roots."),
                ("What is the value of sin^2(θ) + cos^2(θ)?", [("A", "1"), ("B", "0"), ("C", "2"), ("D", "tan(θ)")], "A", "Fundamental Pythagorean trigonometric identity."),
            ]
        elif is_chem:
            mcq_pool = [
                ("The molar volume of an ideal gas at STP is:", [("A", "22.4 L/mol"), ("B", "11.2 L/mol"), ("C", "2.24 L/mol"), ("D", "44.8 L/mol")], "A", "At 273.15 K and 1 atm, 1 mol of ideal gas occupies 22.4 L."),
                ("What is the approximate bond angle in a water (H2O) molecule according to VSEPR theory?", [("A", "104.5°"), ("B", "109.5°"), ("C", "120°"), ("D", "180°")], "A", "Two lone pairs compress the H-O-H angle from 109.5° to 104.5°."),
                ("Which rule states that no two electrons in an atom can have the same four quantum numbers?", [("A", "Pauli Exclusion Principle"), ("B", "Hund's Rule"), ("C", "Aufbau Principle"), ("D", "Dalton's Law")], "A", "Pauli Exclusion limits each orbital to two opposite-spin electrons."),
                ("Which factor speeds up both forward and reverse reactions equally without shifting equilibrium?", [("A", "Catalyst"), ("B", "Temperature"), ("C", "Pressure"), ("D", "Concentration")], "A", "Catalysts lower activation energy symmetrically."),
            ]
        elif is_see:
            mcq_pool = [
                ("The SI unit of liquid pressure is:", [("A", "Pascal (Pa)"), ("B", "Newton (N)"), ("C", "Joule (J)"), ("D", "Watt (W)")], "A", "1 Pa = 1 N/m^2."),
                ("1 unit of household electricity (1 kWh) equals:", [("A", "3.6 × 10^6 J"), ("B", "3.6 × 10^3 J"), ("C", "1000 J"), ("D", "60 J")], "A", "1 kW × 3600 s = 3,600,000 J."),
                ("A solution with pH = 3 is:", [("A", "Strongly acidic"), ("B", "Neutral"), ("C", "Weakly basic"), ("D", "Strongly basic")], "A", "Solutions below pH 7 are acidic."),
                ("Transformers work only on:", [("A", "Alternating Current (AC)"), ("B", "Direct Current (DC)"), ("C", "Static charge"), ("D", "Chemical cells")], "A", "Mutual induction requires a changing magnetic flux from AC."),
            ]
        else:
            mcq_pool = [
                ("For a body of constant mass, Newton's second law reduces to:", [("A", "F_net = ma"), ("B", "F_net = mv"), ("C", "F_net = m/a"), ("D", "F_net = p/t")], "A", "F_net = dp/dt = m(dv/dt) = ma for constant mass."),
                ("The SI unit of work done is equivalent to:", [("A", "N·m"), ("B", "N/m"), ("C", "kg·m/s"), ("D", "J/s")], "A", "1 Joule = 1 Newton × 1 meter."),
                ("Action and reaction forces in Newton's third law do not cancel because they:", [("A", "Act on two different bodies"), ("B", "Have unequal magnitudes"), ("C", "Act in the same direction"), ("D", "Have different units")], "A", "Forces cancel only when acting on the same body."),
                ("Acceleration due to gravity g at altitude h (h << R) changes as:", [("A", "Decreases slightly"), ("B", "Increases linearly"), ("C", "Becomes zero"), ("D", "Remains constant")], "A", "g_h = g(1 - 2h/R) decreases as altitude increases."),
                ("If net force doubles at constant mass, acceleration:", [("A", "Doubles"), ("B", "Halves"), ("C", "Stays unchanged"), ("D", "Quadruples")], "A", "a = F_net / m is directly proportional to F_net."),
                ("Which quantity is conserved in the absence of non-conservative forces?", [("A", "Total mechanical energy"), ("B", "Velocity"), ("C", "Displacement"), ("D", "Power")], "A", "KE + PE remains constant under conservative forces."),
                ("The rate of doing work is called:", [("A", "Power"), ("B", "Impulse"), ("C", "Momentum"), ("D", "Inertia")], "A", "P = W/t has SI unit Watt (J/s)."),
            ]

        results: list[GeneratedQuestionDTO] = []
        mcq_i = 0
        for slot in request.section_slots:
            sec_group = slot["section_group"]
            q_type = slot["question_type"]
            pts = float(slot["max_points"])
            pattern_tag = slot["default_pattern_tag"]

            if q_type == "mcq":
                prompt_t, opts, ans, exp = mcq_pool[mcq_i % len(mcq_pool)]
                mcq_i += 1
                results.append(
                    GeneratedQuestionDTO(
                        question_type="mcq",
                        difficulty=request.difficulty,
                        prompt=prompt_t,
                        topic_name=topic_label,
                        options=[GeneratedOptionDTO(lbl, txt) for lbl, txt in opts],
                        expected_answer=ans,
                        explanation=exp,
                        max_points=pts,
                        misconception_tag="conceptual_mcq_trap",
                        section_group=sec_group,
                        pyq_pattern_tag=f"{pattern_tag} · Conceptual Trap MCQ",
                    )
                )
            elif q_type == "short_answer":
                part_a = round(pts * 0.4, 2)
                part_b = round(pts - part_a, 2)
                if is_chem:
                    prompt = (
                        f"(a) Define limiting reagent in a balanced chemical reaction. [{part_a:g}] "
                        f"(b) Calculate the number of moles in 44 g of CO2 (molar mass = 44 g/mol) and its volume at STP. [{part_b:g}]"
                    )
                    expected = "(a) The limiting reagent is the reactant completely consumed first, limiting product yield. (b) n = 44/44 = 1 mol; volume at STP = 22.4 L."
                    kws_a, kws_b = ["limiting", "consumed", "first", "product"], ["mole", "22.4", "stp"]
                elif is_math:
                    prompt = (
                        f"(a) State the power rule of differentiation. [{part_a:g}] "
                        f"(b) Differentiate f(x) = 3x^2 + 4x and evaluate at x = 2. [{part_b:g}]"
                    )
                    expected = "(a) d/dx(x^n) = n*x^(n-1). (b) f'(x) = 6x + 4, so f'(2) = 16."
                    kws_a, kws_b = ["power", "rule", "derivative"], ["6x", "16"]
                elif is_see:
                    prompt = (
                        f"(a) Give scientific reason why a steel ship floats while an iron nail sinks in water. [{part_a:g}] "
                        f"(b) Write the relation for liquid pressure and state its SI unit. [{part_b:g}]"
                    )
                    expected = "(a) A hollow ship has lower average density than water and displaces its own weight. (b) P = h*d*g, SI unit Pascal (Pa)."
                    kws_a, kws_b = ["density", "displace", "weight", "float"], ["hdg", "pascal"]
                else:
                    prompt = (
                        f"(a) Why do action and reaction forces never cancel each other? [{part_a:g}] "
                        f"(b) A 5 kg block experiences 30 N forward force and 10 N friction. Find its acceleration. [{part_b:g}]"
                    )
                    expected = "(a) They act on two different bodies. (b) F_net = 30 - 10 = 20 N, a = F_net / m = 20 / 5 = 4 m/s^2."
                    kws_a, kws_b = ["different", "bodies", "cancel"], ["20", "4", "m/s"]

                results.append(
                    GeneratedQuestionDTO(
                        question_type="short_answer",
                        difficulty=request.difficulty,
                        prompt=prompt,
                        topic_name=topic_label,
                        expected_answer=expected,
                        explanation=expected,
                        marking_rubric=[
                            {"criterion": "Part (a): Concept / Law / Reason", "points": part_a, "keywords": kws_a},
                            {"criterion": "Part (b): Formula / Steps / Final Value with Units", "points": part_b, "keywords": kws_b},
                        ],
                        max_points=pts,
                        misconception_tag="incomplete_multipart_step",
                        section_group=sec_group,
                        pyq_pattern_tag=f"{pattern_tag} · Concept + Numerical",
                    )
                )
            else:
                if pts >= 7.0:
                    pa, pb, pc = 2.0, 3.0, round(pts - 5.0, 2)
                    rubric = [
                        {"criterion": "Part (a): Formal law / principle statement", "points": pa, "keywords": ["law", "momentum", "force", "energy", "equilibrium"]},
                        {"criterion": "Part (b): Step-by-step derivation with conditions", "points": pb, "keywords": ["derive", "constant", "rate", "formula"]},
                        {"criterion": "Part (c): Numerical substitution, answer & SI units", "points": pc, "keywords": ["unit", "si", "answer", "result"]},
                    ]
                    if is_chem:
                        prompt = "(a) State the ideal gas law and define each term with SI units. [2] (b) Derive the relation Kp = Kc(RT)^Δn for a reversible gaseous reaction. [3] (c) Compute the moles of gas in a 22.4 L vessel at STP (273.15 K, 1 atm). [3]"
                        expected = "(a) PV = nRT with P in Pa/atm, V in m^3/L, n in mol, T in K. (b) Substitute P_i = [i]RT into Kp expression to obtain Kp = Kc(RT)^Δn. (c) n = 1 mol."
                    elif is_math:
                        prompt = "(a) State the Fundamental Theorem of Calculus / power rule of integration. [2] (b) Evaluate ∫ (3x^2 + 2x) dx step by step including +C. [3] (c) Find the definite integral of f(x) = x^2 from x = 0 to x = 3. [3]"
                        expected = "(a) If F'(x)=f(x), ∫_a^b f(x)dx = F(b)-F(a). (b) x^3 + x^2 + C. (c) [x^3/3]_0^3 = 9 sq. units."
                    else:
                        prompt = "(a) State Newton's second law of motion in terms of linear momentum. [2] (b) Derive F_net = m*a for a body of constant mass. [3] (c) A 1200 kg microbus accelerates from rest to 15 m/s in 5 s. Find the net force required. [3]"
                        expected = "(a) Rate of change of linear momentum is directly proportional to net force (F = dp/dt). (b) With p=mv and constant m, F = m(dv/dt) = ma. (c) a = 15/5 = 3 m/s^2; F_net = 1200 × 3 = 3600 N."
                else:
                    pa = round(pts * 0.5, 2)
                    pb = round(pts - pa, 2)
                    rubric = [
                        {"criterion": "Part (a): Principle / everyday application", "points": pa, "keywords": ["pascal", "law", "pressure", "transformer", "acid"]},
                        {"criterion": "Part (b): Numerical steps and SI units", "points": pb, "keywords": ["formula", "unit", "answer"]},
                    ]
                    prompt = f"(a) State Pascal's law and mention one practical use in Nepal. [{pa:g}] (b) In a hydraulic press, a force of 50 N acts on area 0.02 m^2. Find the force produced on area 0.4 m^2. [{pb:g}]"
                    expected = "(a) Pressure applied to an enclosed fluid is transmitted equally; used in hydraulic brakes. (b) F2 = F1 * (A2/A1) = 50 * (0.4/0.02) = 1000 N."

                results.append(
                    GeneratedQuestionDTO(
                        question_type="exam_oriented",
                        difficulty=request.difficulty,
                        prompt=prompt,
                        topic_name=topic_label,
                        expected_answer=expected,
                        explanation=expected,
                        marking_rubric=rubric,
                        max_points=pts,
                        misconception_tag="missing_derivation_step",
                        section_group=sec_group,
                        pyq_pattern_tag=f"{pattern_tag} · State + Derive + Numerical",
                    )
                )
        return results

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
