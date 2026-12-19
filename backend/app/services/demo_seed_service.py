"""Create a realistic Grade 11 Science demo student with real DB-graded assessments and analytics.

Disabled automatically when APP_ENV=production or AUTH_MODE=supabase.
All scores, mastery statuses, mistake patterns, and recommendations are computed by the
real deterministic evaluators and AnalyticsService — nothing is hardcoded in the dashboard.
"""

import uuid
from collections import defaultdict
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import Settings
from app.core.exceptions import NotFoundError
from app.core.security import create_access_token, hash_password
from app.db.models.assessment import (
    AnswerOption,
    Assessment,
    AssessmentResult,
    Question,
    StudentAnswer,
)
from app.db.models.conversation import Conversation, Message
from app.db.models.curriculum import CurriculumGrade, Subject, Topic
from app.db.models.roadmap import RoadmapProgress
from app.domain.assessments.evaluators import evaluate_mcq, evaluate_numerical
from app.repositories.student_repository import StudentRepository
from app.repositories.user_repository import UserRepository
from app.schemas.auth import AuthUserResponse, TokenResponse
from app.services.analytics_service import AnalyticsService


async def _create_graded_assessment(
    session: AsyncSession,
    *,
    student_id: uuid.UUID,
    subject_id: uuid.UUID,
    topic_id: uuid.UUID | None,
    title: str,
    difficulty: str,
    submitted_at: datetime,
    items: list[dict],
) -> None:
    assessment = Assessment(
        student_id=student_id,
        subject_id=subject_id,
        topic_id=topic_id,
        title=title,
        difficulty=difficulty,
        status="submitted",
        language="en",
        question_count=len(items),
        provider_mode="demo_seed",
        curriculum_grounded=True,
        submitted_at=submitted_at,
    )
    session.add(assessment)
    await session.flush()

    answer_rows: list[StudentAnswer] = []
    topic_stats: dict[str, dict] = defaultdict(
        lambda: {"attempts": 0, "correct": 0, "score": 0.0, "max_score": 0.0}
    )
    diff_stats: dict[str, dict] = defaultdict(
        lambda: {"attempts": 0, "correct": 0, "score": 0.0, "max_score": 0.0}
    )
    total_score = 0.0
    max_score = 0.0
    correct_count = 0

    for idx, item in enumerate(items):
        q = Question(
            assessment_id=assessment.id,
            topic_id=item["topic"].id,
            order_index=idx,
            question_type=item["type"],
            difficulty=item.get("difficulty", difficulty),
            prompt=item["prompt"],
            topic_name=item["topic"].title,
            given_values=item.get("given_values"),
            expected_answer=item["expected"],
            expected_unit=item.get("unit"),
            explanation=item["explanation"],
            max_points=item.get("max_points", 1.0),
            misconception_tag=item.get("misconception_tag"),
        )
        session.add(q)
        await session.flush()

        options: list[AnswerOption] = []
        for label, text in item.get("options", []):
            opt = AnswerOption(
                question_id=q.id,
                label=label,
                text=text,
                is_correct=(label == item["expected"].upper()),
            )
            session.add(opt)
            options.append(opt)
        await session.flush()
        loaded_q = (
            await session.execute(
                select(Question).options(selectinload(Question.options)).where(Question.id == q.id)
            )
        ).scalar_one()

        outcome = (
            evaluate_mcq(loaded_q, item["submitted"])
            if loaded_q.question_type == "mcq"
            else evaluate_numerical(loaded_q, item["submitted"])
        )

        ans = StudentAnswer(
            assessment_id=assessment.id,
            question_id=q.id,
            student_id=student_id,
            submitted_answer=item["submitted"],
            is_correct=outcome.is_correct,
            score_awarded=round(outcome.score_awarded, 2),
            max_points=q.max_points,
            time_taken_seconds=item.get("time_taken_seconds", 32),
            evaluation_method=outcome.evaluation_method,
            feedback=outcome.feedback,
        )
        ans.created_at = submitted_at - timedelta(seconds=(len(items) - idx) * 20)
        answer_rows.append(ans)

        total_score += outcome.score_awarded
        max_score += q.max_points
        correct_count += 1 if outcome.is_correct else 0

        tb = topic_stats[q.topic_name]
        tb["attempts"] += 1
        tb["correct"] += 1 if outcome.is_correct else 0
        tb["score"] += outcome.score_awarded
        tb["max_score"] += q.max_points

        db = diff_stats[q.difficulty]
        db["attempts"] += 1
        db["correct"] += 1 if outcome.is_correct else 0
        db["score"] += outcome.score_awarded
        db["max_score"] += q.max_points

    session.add_all(answer_rows)
    percentage = round((total_score / max_score * 100.0) if max_score > 0 else 0.0, 2)
    session.add(
        AssessmentResult(
            assessment_id=assessment.id,
            student_id=student_id,
            total_score=round(total_score, 2),
            max_score=round(max_score, 2),
            percentage=percentage,
            correct_count=correct_count,
            total_questions=len(items),
            topic_breakdown_json=[
                {
                    "name": name,
                    "attempts": s["attempts"],
                    "correct": s["correct"],
                    "score": round(s["score"], 2),
                    "max_score": round(s["max_score"], 2),
                    "accuracy_percentage": round(
                        (s["score"] / s["max_score"] * 100.0) if s["max_score"] > 0 else 0.0,
                        2,
                    ),
                }
                for name, s in topic_stats.items()
            ],
            difficulty_breakdown_json=[
                {
                    "name": name,
                    "attempts": s["attempts"],
                    "correct": s["correct"],
                    "score": round(s["score"], 2),
                    "max_score": round(s["max_score"], 2),
                    "accuracy_percentage": round(
                        (s["score"] / s["max_score"] * 100.0) if s["max_score"] > 0 else 0.0,
                        2,
                    ),
                }
                for name, s in diff_stats.items()
            ],
            summary_feedback=(
                f"You scored {round(total_score, 2)}/{round(max_score, 2)} ({percentage}%). "
                + (
                    "Strong command of these foundations!"
                    if percentage >= 80
                    else "Solid practice — review missed concepts in Learn Mode."
                )
            ),
        )
    )
    await session.flush()


async def _seed_grade_12_board_demo(
    session: AsyncSession, settings: Settings
) -> TokenResponse:
    """Create a realistic Grade 12 Science NEB Board demo student with live progress & roadmap."""
    grade_12 = (
        await session.execute(select(CurriculumGrade).where(CurriculumGrade.grade_number == 12))
    ).scalar_one_or_none()
    if grade_12 is None:
        raise NotFoundError(
            "NEB Grade 12 curriculum is not seeded yet. Run scripts/seed_database.py."
        )

    subjects = (
        (
            await session.execute(
                select(Subject).where(
                    Subject.grade_id == grade_12.id,
                    Subject.code.in_(["PHY-12", "MATH-12", "CHE-12"]),
                )
            )
        )
        .scalars()
        .all()
    )
    subj_by_code = {s.code: s for s in subjects}
    phy = subj_by_code.get("PHY-12")
    math = subj_by_code.get("MATH-12")
    che = subj_by_code.get("CHE-12")
    if phy is None or math is None or che is None:
        raise NotFoundError(
            "PHY-12, MATH-12, or CHE-12 subjects are missing. Run scripts/seed_database.py."
        )

    topic_rows = (await session.execute(select(Topic))).scalars().all()
    t = {topic.slug: topic for topic in topic_rows}

    email = f"demo_g12_{uuid.uuid4().hex[:8]}@gyaana.edu.np"
    user = await UserRepository(session).create(
        email=email,
        password_hash=hash_password(f"Demo_{uuid.uuid4().hex}_!"),
        full_name="Aarav Shrestha",
    )
    student = await StudentRepository(session).create(
        auth_user_id=user.id,
        display_name="Aarav Shrestha",
        grade_id=grade_12.id,
        stream="science",
        preferred_language="en",
        learning_level="intermediate",
        academic_goals=[
            "Score A+ in NEB Grade 12 Board Exams",
            "Master LCR Resonance & Organic Name Reactions",
        ],
        subject_ids=[phy.id, math.id, che.id],
    )

    now = datetime.now(UTC)

    # 1. NEB Physics — Modern Physics & Thermodynamics (Strong: 100%)
    await _create_graded_assessment(
        session,
        student_id=student.id,
        subject_id=phy.id,
        topic_id=t["photoelectric-modern-physics"].id,
        title="NEB Physics — Modern Physics & Thermodynamics",
        difficulty="medium",
        submitted_at=now - timedelta(days=2),
        items=[
            {
                "topic": t["photoelectric-modern-physics"],
                "type": "mcq",
                "difficulty": "easy",
                "prompt": "In Einstein's photoelectric equation $hf = \\phi + K_{\\max}$, $\\phi$ represents:",
                "options": [
                    ("A", "Work function of the metal"),
                    ("B", "Stopping potential"),
                    ("C", "Threshold wavelength"),
                    ("D", "Photon momentum"),
                ],
                "expected": "A",
                "submitted": "A",
                "explanation": "The work function $\\phi = hf_0$ is the minimum energy needed to eject an electron from the metal surface.",
                "max_points": 1.0,
            },
            {
                "topic": t["photoelectric-modern-physics"],
                "type": "numerical",
                "difficulty": "medium",
                "prompt": "Convert a photon energy of $2\\text{ eV}$ into Joules ($1\\text{ eV} = 1.6\\times 10^{-19}\\text{ J}$). Enter the coefficient in units of $10^{-19}\\text{ J}$.",
                "given_values": {"E": "2 eV"},
                "expected": "3.2",
                "submitted": "3.2",
                "explanation": "$E = 2 \\times 1.6 \\times 10^{-19} = 3.2 \\times 10^{-19}\\text{ J}$.",
                "max_points": 2.0,
            },
            {
                "topic": t["thermodynamics-laws"],
                "type": "mcq",
                "difficulty": "easy",
                "prompt": "For an ideal gas, Mayer's relation between molar specific heats is:",
                "options": [
                    ("A", "$C_p - C_v = R$"),
                    ("B", "$C_p + C_v = R$"),
                    ("C", "$C_v - C_p = R$"),
                    ("D", "$C_p / C_v = R$"),
                ],
                "expected": "A",
                "submitted": "A",
                "explanation": "By the First Law of Thermodynamics, $C_p - C_v = R$.",
                "max_points": 1.0,
            },
            {
                "topic": t["thermodynamics-laws"],
                "type": "numerical",
                "difficulty": "medium",
                "prompt": "A Carnot engine operates between $600\\text{ K}$ and $300\\text{ K}$. Calculate its efficiency in percent (%).",
                "given_values": {"T1": "600 K", "T2": "300 K"},
                "expected": "50",
                "unit": "%",
                "submitted": "50 %",
                "explanation": "$\\eta = (1 - T_2/T_1) \\times 100\\% = (1 - 300/600) \\times 100\\% = 50\\%$.",
                "max_points": 2.0,
            },
        ],
    )

    # 2. NEB Physics — Electricity, AC Circuits & Optics Diagnostic (LCR weak w/ repeated errors)
    await _create_graded_assessment(
        session,
        student_id=student.id,
        subject_id=phy.id,
        topic_id=t["ac-circuits-resonance"].id,
        title="NEB Physics — Electricity, AC Circuits & Optics Diagnostic",
        difficulty="medium",
        submitted_at=now - timedelta(days=1),
        items=[
            {
                "topic": t["electromagnetism-circuits"],
                "type": "mcq",
                "difficulty": "easy",
                "prompt": "Kirchhoff's Voltage Law (KVL) is a direct consequence of conservation of:",
                "options": [
                    ("A", "Energy"),
                    ("B", "Charge"),
                    ("C", "Linear momentum"),
                    ("D", "Mass"),
                ],
                "expected": "A",
                "submitted": "A",
                "explanation": "KVL states that the algebraic sum of potential changes around a closed loop is zero, reflecting conservation of energy.",
                "max_points": 1.0,
            },
            {
                "topic": t["electromagnetism-circuits"],
                "type": "numerical",
                "difficulty": "medium",
                "prompt": "A coil with flux linkage changing by $10\\text{ Wb}$ in $2\\text{ s}$ induces what magnitude of EMF?",
                "given_values": {"dPhi": "10 Wb", "dt": "2 s"},
                "expected": "5",
                "unit": "V",
                "submitted": "20 V",
                "explanation": "By Faraday's law, $|\\varepsilon| = \\Delta\\Phi / \\Delta t = 10 / 2 = 5\\text{ V}$.",
                "max_points": 2.0,
                "misconception_tag": "faraday_division_error",
            },
            {
                "topic": t["ac-circuits-resonance"],
                "type": "mcq",
                "difficulty": "medium",
                "prompt": "In a series LCR circuit at resonance ($X_L = X_C$), the impedance $Z$ equals:",
                "options": [
                    ("A", "$R$"),
                    ("B", "$X_L + X_C$"),
                    ("C", "$\\sqrt{R^2 + X_L^2}$"),
                    ("D", "$0$"),
                ],
                "expected": "A",
                "submitted": "B",
                "explanation": "At resonance $X_L - X_C = 0$, so $Z = \\sqrt{R^2 + (X_L - X_C)^2} = R$.",
                "max_points": 1.0,
                "misconception_tag": "resonance_frequency_error",
            },
            {
                "topic": t["ac-circuits-resonance"],
                "type": "numerical",
                "difficulty": "medium",
                "prompt": "An AC supply has peak voltage $V_0 = 200\\text{ V}$. What is $V_{rms}$? (Take $\\sqrt{2} \\approx 1.414$, round to nearest integer.)",
                "given_values": {"V0": "200 V"},
                "expected": "141",
                "unit": "V",
                "submitted": "200 V",
                "explanation": "$V_{rms} = V_0 / \\sqrt{2} = 200 / 1.414 \\approx 141\\text{ V}$.",
                "max_points": 2.0,
                "misconception_tag": "rms_peak_confusion",
            },
            {
                "topic": t["wave-optics-interference"],
                "type": "mcq",
                "difficulty": "medium",
                "prompt": "In Young's Double Slit Experiment, doubling screen distance $D$ makes fringe width $\\beta$:",
                "options": [
                    ("A", "Double"),
                    ("B", "Halve"),
                    ("C", "Unchanged"),
                    ("D", "Four times"),
                ],
                "expected": "A",
                "submitted": "A",
                "explanation": "Since $\\beta = \\frac{\\lambda D}{d}$, $\\beta \\propto D$.",
                "max_points": 1.0,
            },
            {
                "topic": t["wave-optics-interference"],
                "type": "numerical",
                "difficulty": "medium",
                "prompt": "If $\\lambda = 600\\text{ nm}$, $D = 1.5\\text{ m}$, and $d = 0.6\\text{ mm}$, calculate fringe width $\\beta$ in millimeters.",
                "given_values": {"lambda": "600 nm", "D": "1.5 m", "d": "0.6 mm"},
                "expected": "1.5",
                "unit": "mm",
                "submitted": "15 mm",
                "explanation": "$\\beta = \\frac{600\\times 10^{-9} \\times 1.5}{0.6\\times 10^{-3}} = 1.5\\times 10^{-3}\\text{ m} = 1.5\\text{ mm}$.",
                "max_points": 2.0,
                "misconception_tag": "si_unit_error",
            },
        ],
    )

    # 3. NEB Mathematics & Chemistry Board Check
    await _create_graded_assessment(
        session,
        student_id=student.id,
        subject_id=math.id,
        topic_id=t["differential-equations-12"].id,
        title="NEB Mathematics & Chemistry Board Check",
        difficulty="medium",
        submitted_at=now - timedelta(hours=4),
        items=[
            {
                "topic": t["complex-de-moivre"],
                "type": "mcq",
                "difficulty": "easy",
                "prompt": "For cube roots of unity ($1, \\omega, \\omega^2$), what is $1 + \\omega + \\omega^2$?",
                "options": [
                    ("A", "$0$"),
                    ("B", "$1$"),
                    ("C", "$-1$"),
                    ("D", "$3$"),
                ],
                "expected": "A",
                "submitted": "A",
                "explanation": "The sum of all three cube roots of unity is always $0$.",
                "max_points": 1.0,
            },
            {
                "topic": t["complex-de-moivre"],
                "type": "numerical",
                "difficulty": "easy",
                "prompt": "What is the modulus $|3 + 4i|$?",
                "given_values": {"z": "3 + 4i"},
                "expected": "5",
                "submitted": "5",
                "explanation": "$|3 + 4i| = \\sqrt{3^2 + 4^2} = \\sqrt{25} = 5$.",
                "max_points": 1.0,
            },
            {
                "topic": t["integration-methods-12"],
                "type": "mcq",
                "difficulty": "medium",
                "prompt": "Evaluate $\\int_0^3 x^2\\,dx$.",
                "options": [
                    ("A", "$9$"),
                    ("B", "$6$"),
                    ("C", "$27$"),
                    ("D", "$18$"),
                ],
                "expected": "A",
                "submitted": "A",
                "explanation": "$[x^3/3]_0^3 = 27/3 = 9$.",
                "max_points": 1.0,
            },
            {
                "topic": t["integration-methods-12"],
                "type": "mcq",
                "difficulty": "hard",
                "prompt": "Which rule is used to evaluate $\\int x e^x\\,dx$?",
                "options": [
                    ("A", "Integration by parts"),
                    ("B", "L'Hôpital's rule"),
                    ("C", "Cramer's rule"),
                    ("D", "Chain rule only"),
                ],
                "expected": "A",
                "submitted": "D",
                "explanation": "Products like $x e^x$ use integration by parts: $\\int u\\,dv = uv - \\int v\\,du$.",
                "max_points": 1.0,
                "misconception_tag": "integration_parts_error",
            },
            {
                "topic": t["differential-equations-12"],
                "type": "mcq",
                "difficulty": "medium",
                "prompt": "For $\\frac{dy}{dx} + Py = Q$, the integrating factor (IF) is:",
                "options": [
                    ("A", "$e^{\\int P\\,dx}$"),
                    ("B", "$e^{\\int Q\\,dx}$"),
                    ("C", "$\\int P\\,dx$"),
                    ("D", "$e^{-\\int P\\,dx}$"),
                ],
                "expected": "A",
                "submitted": "D",
                "explanation": "First-order linear ODEs use $IF = e^{\\int P\\,dx}$.",
                "max_points": 1.0,
                "misconception_tag": "integrating_factor_sign_error",
            },
            {
                "topic": t["differential-equations-12"],
                "type": "mcq",
                "difficulty": "medium",
                "prompt": "The order of the differential equation $\\frac{d^2y}{dx^2} + 3\\left(\\frac{dy}{dx}\\right)^4 = 0$ is:",
                "options": [
                    ("A", "$2$"),
                    ("B", "$4$"),
                    ("C", "$1$"),
                    ("D", "$3$"),
                ],
                "expected": "A",
                "submitted": "B",
                "explanation": "Order is the highest derivative present ($2$), not the exponent ($4$).",
                "max_points": 1.0,
                "misconception_tag": "ode_order_degree_confusion",
            },
            {
                "topic": t["volumetric-ionic-equilibrium"],
                "type": "numerical",
                "difficulty": "easy",
                "prompt": "What is the pH of a $0.001\\text{ M}$ HCl solution (strong acid)?",
                "given_values": {"[H+]": "10^-3 M"},
                "expected": "3",
                "submitted": "3",
                "explanation": "$pH = -\\log_{10}(10^{-3}) = 3$.",
                "max_points": 1.0,
            },
            {
                "topic": t["volumetric-ionic-equilibrium"],
                "type": "mcq",
                "difficulty": "medium",
                "prompt": "For a diprotic acid like $\\text{H}_2\\text{SO}_4$, Normality $N$ equals:",
                "options": [
                    ("A", "$2M$"),
                    ("B", "$M$"),
                    ("C", "$M/2$"),
                    ("D", "$3M$"),
                ],
                "expected": "A",
                "submitted": "A",
                "explanation": "$N = n \\times M = 2M$ since $\\text{H}_2\\text{SO}_4$ releases two $\\text{H}^+$ ions.",
                "max_points": 1.0,
            },
            {
                "topic": t["organic-name-reactions"],
                "type": "mcq",
                "difficulty": "medium",
                "prompt": "Aldol condensation requires an aldehyde or ketone to contain:",
                "options": [
                    ("A", "An $\\alpha$-hydrogen atom"),
                    ("B", "A benzene ring"),
                    ("C", "No $\\alpha$-hydrogen"),
                    ("D", "A nitro group"),
                ],
                "expected": "A",
                "submitted": "A",
                "explanation": "Enolate formation in Aldol condensation requires at least one $\\alpha$-hydrogen.",
                "max_points": 1.0,
            },
            {
                "topic": t["organic-name-reactions"],
                "type": "mcq",
                "difficulty": "medium",
                "prompt": "Which test distinguishes $1^\\circ$, $2^\\circ$, and $3^\\circ$ alcohols by color?",
                "options": [
                    ("A", "Victor Meyer's test"),
                    ("B", "Tollen's test"),
                    ("C", "Fehling's test"),
                    ("D", "Carbylamine test"),
                ],
                "expected": "A",
                "submitted": "B",
                "explanation": "Victor Meyer's test produces blood red ($1^\\circ$), blue ($2^\\circ$), and colorless ($3^\\circ$) solutions.",
                "max_points": 1.0,
                "misconception_tag": "organic_distinction_test_error",
            },
        ],
    )

    # Seed realistic Grade 12 Roadmap progress (makes Electricity & Magnetism Highest-ROI Next Step)
    session.add_all(
        [
            RoadmapProgress(
                student_id=student.id,
                grade_number=12,
                subject_code="PHY-12",
                unit_slug="heat-thermodynamics",
                status="mastered",
                confidence_level=3,
            ),
            RoadmapProgress(
                student_id=student.id,
                grade_number=12,
                subject_code="PHY-12",
                unit_slug="modern-physics",
                status="revised",
                confidence_level=2,
            ),
            RoadmapProgress(
                student_id=student.id,
                grade_number=12,
                subject_code="PHY-12",
                unit_slug="electricity-magnetism",
                status="in_progress",
                confidence_level=1,
            ),
            RoadmapProgress(
                student_id=student.id,
                grade_number=12,
                subject_code="PHY-12",
                unit_slug="wave-and-optics",
                status="in_progress",
                confidence_level=2,
            ),
            RoadmapProgress(
                student_id=student.id,
                grade_number=12,
                subject_code="MATH-12",
                unit_slug="algebra-12",
                status="mastered",
                confidence_level=3,
            ),
            RoadmapProgress(
                student_id=student.id,
                grade_number=12,
                subject_code="MATH-12",
                unit_slug="calculus-12",
                status="in_progress",
                confidence_level=1,
            ),
            RoadmapProgress(
                student_id=student.id,
                grade_number=12,
                subject_code="CHE-12",
                unit_slug="physical-chemistry-12",
                status="revised",
                confidence_level=2,
            ),
            RoadmapProgress(
                student_id=student.id,
                grade_number=12,
                subject_code="CHE-12",
                unit_slug="organic-chemistry-12",
                status="in_progress",
                confidence_level=1,
            ),
        ]
    )

    # Seed one realistic Grade 12 tutoring conversation
    conv = Conversation(
        student_id=student.id,
        subject_id=phy.id,
        topic_id=t["ac-circuits-resonance"].id,
        title="LCR resonance frequency & phasor diagram",
        mode="learn",
        language="en",
    )
    session.add(conv)
    await session.flush()
    session.add_all(
        [
            Message(
                conversation_id=conv.id,
                role="user",
                content="How does LCR resonance work in NEB Grade 12 AC circuits?",
                mode="learn",
                language="en",
            ),
            Message(
                conversation_id=conv.id,
                role="assistant",
                content=(
                    "In a series LCR circuit, inductive reactance $X_L = \\omega L$ rises with frequency while "
                    "capacitive reactance $X_C = \\frac{1}{\\omega C}$ drops.\n\n"
                    "At **resonance**, $X_L = X_C$, so impedance reaches its minimum $Z = R$ and current peaks at:\n\n"
                    "$$f_0 = \\frac{1}{2\\pi\\sqrt{LC}}$$\n\n"
                    "Try sliding frequency $f$ in the **LCR Resonance Visual Lab** until the phase angle hits $\\phi = 0^\\circ$!"
                ),
                mode="learn",
                language="en",
                curriculum_grounded=True,
                provider_mode=settings.ai_provider,
            ),
        ]
    )

    await AnalyticsService(session).recompute_student_analytics(student.id)
    await session.commit()

    token, expires_in = create_access_token(
        user_id=user.id, email=user.email, settings=settings, role=user.role
    )
    return TokenResponse(
        access_token=token,
        expires_in=expires_in,
        user=AuthUserResponse(
            user_id=user.id,
            email=user.email,
            full_name=user.full_name,
            auth_provider="local",
            role=user.role,
        ),
    )


async def create_demo_student_with_progress(
    session: AsyncSession, settings: Settings, grade_number: int = 11
) -> TokenResponse:
    """Create a fresh Grade 11 or Grade 12 Science demo student with real graded quiz history."""
    if grade_number == 12:
        return await _seed_grade_12_board_demo(session, settings)

    grade_11 = (
        await session.execute(select(CurriculumGrade).where(CurriculumGrade.grade_number == 11))
    ).scalar_one_or_none()
    if grade_11 is None:
        raise NotFoundError(
            "NEB Grade 11 curriculum is not seeded yet. Run scripts/seed_database.py."
        )

    subjects = (
        (
            await session.execute(
                select(Subject).where(
                    Subject.grade_id == grade_11.id, Subject.code.in_(["PHY-11", "MATH-11"])
                )
            )
        )
        .scalars()
        .all()
    )
    subj_by_code = {s.code: s for s in subjects}
    phy = subj_by_code.get("PHY-11")
    math = subj_by_code.get("MATH-11")
    if phy is None or math is None:
        raise NotFoundError("PHY-11 or MATH-11 subjects are missing. Run scripts/seed_database.py.")

    topic_rows = (await session.execute(select(Topic))).scalars().all()
    t = {topic.slug: topic for topic in topic_rows}

    email = f"demo_rich_{uuid.uuid4().hex[:8]}@gyaana.edu.np"
    user = await UserRepository(session).create(
        email=email,
        password_hash=hash_password(f"Demo_{uuid.uuid4().hex}_!"),
        full_name="Aarav Shrestha",
    )
    student = await StudentRepository(session).create(
        auth_user_id=user.id,
        display_name="Aarav Shrestha",
        grade_id=grade_11.id,
        stream="science",
        preferred_language="en",
        learning_level="intermediate",
        academic_goals=[
            "Score A+ in NEB Grade 11 Physics",
            "Build confidence in Calculus integration",
        ],
        subject_ids=[phy.id, math.id],
    )

    now = datetime.now(UTC)

    # 1. Physics — Kinematics Check (Strong: 2/2 = 100%)
    await _create_graded_assessment(
        session,
        student_id=student.id,
        subject_id=phy.id,
        topic_id=t["kinematics"].id,
        title="Physics — Kinematics Check",
        difficulty="easy",
        submitted_at=now - timedelta(days=2),
        items=[
            {
                "topic": t["kinematics"],
                "type": "mcq",
                "difficulty": "easy",
                "prompt": "Which equation relates final velocity $v$, initial velocity $u$, uniform acceleration $a$, and displacement $s$?",
                "options": [
                    ("A", "$v^2 = u^2 + 2as$"),
                    ("B", "$v = u + 2as$"),
                    ("C", "$s = vt + at$"),
                    ("D", "$v^2 = u + as$"),
                ],
                "expected": "A",
                "submitted": "A",
                "explanation": "Eliminating time $t$ from $v = u + at$ and $s = ut + \\frac{1}{2}at^2$ gives $v^2 = u^2 + 2as$.",
                "max_points": 1.0,
            },
            {
                "topic": t["kinematics"],
                "type": "numerical",
                "difficulty": "easy",
                "prompt": "A bus starts from rest ($u = 0$) and accelerates uniformly at $2\\text{ m/s}^2$ for $5\\text{ s}$. Find its final velocity.",
                "given_values": {"u": "0 m/s", "a": "2 m/s^2", "t": "5 s"},
                "expected": "10",
                "unit": "m/s",
                "submitted": "10 m/s",
                "explanation": "$v = u + at = 0 + 2 \\times 5 = 10\\text{ m/s}$.",
                "max_points": 2.0,
            },
        ],
    )

    # 2. Physics — Forces & Energy Diagnostic (Newton's Laws: weak w/ repeated si_unit_error; Work/Energy: weak)
    await _create_graded_assessment(
        session,
        student_id=student.id,
        subject_id=phy.id,
        topic_id=t["newtons-laws"].id,
        title="Physics — Forces & Energy Diagnostic",
        difficulty="medium",
        submitted_at=now - timedelta(days=1),
        items=[
            {
                "topic": t["newtons-laws"],
                "type": "mcq",
                "difficulty": "medium",
                "prompt": "According to Newton's second law, for constant mass, net force equals:",
                "options": [
                    ("A", "$m \\cdot a$"),
                    ("B", "$m \\cdot v$"),
                    ("C", "$m / a$"),
                    ("D", "$v / t$"),
                ],
                "expected": "A",
                "submitted": "A",
                "explanation": "$F_{net} = \\frac{dp}{dt} = m \\cdot a$ when mass is constant.",
                "max_points": 1.0,
                "misconception_tag": "force_momentum_confusion",
            },
            {
                "topic": t["newtons-laws"],
                "type": "numerical",
                "difficulty": "medium",
                "prompt": "A $500\\text{ g}$ cart accelerates at $4\\text{ m/s}^2$. Calculate the net force in Newtons.",
                "given_values": {"m": "500 g = 0.5 kg", "a": "4 m/s^2"},
                "expected": "2",
                "unit": "N",
                "submitted": "2000 N",
                "explanation": "Convert mass to SI units first: $m = 0.5\\text{ kg}$, so $F = 0.5 \\times 4 = 2\\text{ N}$.",
                "max_points": 2.0,
                "misconception_tag": "si_unit_error",
            },
            {
                "topic": t["newtons-laws"],
                "type": "numerical",
                "difficulty": "medium",
                "prompt": "What net force accelerates a $200\\text{ g}$ ball at $5\\text{ m/s}^2$?",
                "given_values": {"m": "200 g = 0.2 kg", "a": "5 m/s^2"},
                "expected": "1",
                "unit": "N",
                "submitted": "1000 N",
                "explanation": "Convert $200\\text{ g} = 0.2\\text{ kg}$ first: $F = 0.2 \\times 5 = 1\\text{ N}$.",
                "max_points": 2.0,
                "misconception_tag": "si_unit_error",
            },
            {
                "topic": t["work-energy-power"],
                "type": "mcq",
                "difficulty": "medium",
                "prompt": "When force is perpendicular to displacement ($\\theta = 90^\\circ$), the work done is:",
                "options": [
                    ("A", "$F \\cdot s$"),
                    ("B", "$0\\text{ J}$"),
                    ("C", "$-F \\cdot s$"),
                    ("D", "$\\frac{1}{2}Fs$"),
                ],
                "expected": "B",
                "submitted": "A",
                "explanation": "$W = Fs\\cos(90^\\circ) = 0\\text{ J}$.",
                "max_points": 1.0,
                "misconception_tag": "angle_work_error",
            },
            {
                "topic": t["work-energy-power"],
                "type": "numerical",
                "difficulty": "medium",
                "prompt": "Find the kinetic energy of a $2\\text{ kg}$ body moving at $4\\text{ m/s}$.",
                "given_values": {"m": "2 kg", "v": "4 m/s"},
                "expected": "16",
                "unit": "J",
                "submitted": "8 J",
                "explanation": "$KE = \\frac{1}{2}mv^2 = \\frac{1}{2}(2)(4^2) = 16\\text{ J}$ (remember to square $v$).",
                "max_points": 2.0,
                "misconception_tag": "kinetic_energy_square_error",
            },
        ],
    )

    # 3. Mathematics — Algebra to Calculus Diagnostic (Algebra strong, Differentiation strong, Integration weak)
    await _create_graded_assessment(
        session,
        student_id=student.id,
        subject_id=math.id,
        topic_id=t["integration"].id,
        title="Mathematics — Algebra & Calculus Check",
        difficulty="medium",
        submitted_at=now - timedelta(hours=3),
        items=[
            {
                "topic": t["algebra"],
                "type": "mcq",
                "difficulty": "easy",
                "prompt": "A quadratic equation has real and equal roots when its discriminant $D = b^2 - 4ac$ is:",
                "options": [
                    ("A", "$D > 0$"),
                    ("B", "$D = 0$"),
                    ("C", "$D < 0$"),
                    ("D", "$D = 1$"),
                ],
                "expected": "B",
                "submitted": "B",
                "explanation": "When $D = 0$, both roots equal $-\\frac{b}{2a}$.",
                "max_points": 1.0,
            },
            {
                "topic": t["algebra"],
                "type": "numerical",
                "difficulty": "easy",
                "prompt": "Evaluate the discriminant $b^2 - 4ac$ for $x^2 - 6x + 9 = 0$.",
                "given_values": {"a": 1, "b": -6, "c": 9},
                "expected": "0",
                "submitted": "0",
                "explanation": "$D = (-6)^2 - 4(1)(9) = 36 - 36 = 0$.",
                "max_points": 1.0,
            },
            {
                "topic": t["differentiation"],
                "type": "mcq",
                "difficulty": "medium",
                "prompt": "What is $\\frac{d}{dx}(x^3)$?",
                "options": [
                    ("A", "$3x^2$"),
                    ("B", "$x^2$"),
                    ("C", "$3x^3$"),
                    ("D", "$\\frac{x^4}{4}$"),
                ],
                "expected": "A",
                "submitted": "A",
                "explanation": "Power rule: $\\frac{d}{dx}(x^n) = nx^{n-1} = 3x^2$.",
                "max_points": 1.0,
            },
            {
                "topic": t["differentiation"],
                "type": "numerical",
                "difficulty": "medium",
                "prompt": "Find $f'(2)$ for $f(x) = 3x^2$.",
                "given_values": {"f(x)": "3x^2", "x": 2},
                "expected": "12",
                "submitted": "12",
                "explanation": "$f'(x) = 6x$, so $f'(2) = 12$.",
                "max_points": 1.0,
            },
            {
                "topic": t["integration"],
                "type": "mcq",
                "difficulty": "medium",
                "prompt": "Evaluate $\\int 2x\\,dx$.",
                "options": [
                    ("A", "$x^2 + C$"),
                    ("B", "$2x^2$"),
                    ("C", "$x^2$"),
                    ("D", "$2 + C$"),
                ],
                "expected": "A",
                "submitted": "C",
                "explanation": "Always include the constant of integration $+C$ for indefinite integrals: $x^2 + C$.",
                "max_points": 1.0,
                "misconception_tag": "missing_constant_of_integration",
            },
            {
                "topic": t["integration"],
                "type": "mcq",
                "difficulty": "medium",
                "prompt": "Evaluate $\\int 3x^2\\,dx$.",
                "options": [
                    ("A", "$x^3 + C$"),
                    ("B", "$x^3$"),
                    ("C", "$6x + C$"),
                    ("D", "$3x^3 + C$"),
                ],
                "expected": "A",
                "submitted": "B",
                "explanation": "Using $\\int x^n dx = \\frac{x^{n+1}}{n+1}+C$, $\\int 3x^2 dx = x^3 + C$.",
                "max_points": 1.0,
                "misconception_tag": "missing_constant_of_integration",
            },
            {
                "topic": t["integration"],
                "type": "numerical",
                "difficulty": "hard",
                "prompt": "Evaluate the definite integral $\\int_0^2 2x\\,dx$.",
                "given_values": {"a": 0, "b": 2},
                "expected": "4",
                "submitted": "4",
                "explanation": "$[x^2]_0^2 = 2^2 - 0^2 = 4$.",
                "max_points": 1.0,
            },
        ],
    )

    # Seed one realistic tutoring conversation so "Continue learning" is populated too.
    conv = Conversation(
        student_id=student.id,
        subject_id=phy.id,
        topic_id=t["newtons-laws"].id,
        title="Newton's second law & SI unit conversion",
        mode="learn",
        language="en",
    )
    session.add(conv)
    await session.flush()
    session.add_all(
        [
            Message(
                conversation_id=conv.id,
                role="user",
                content="Why did I lose marks using 500 g in F = m * a?",
                mode="learn",
                language="en",
            ),
            Message(
                conversation_id=conv.id,
                role="assistant",
                content=(
                    "Great question! Newton's second law uses SI units: $1\\text{ N} = 1\\text{ kg}\\cdot\\text{m/s}^2$.\n\n"
                    "So before plugging mass into $$F_{net} = m \\cdot a$$ always convert grams to kilograms ($500\\text{ g} = 0.5\\text{ kg}$)."
                ),
                mode="learn",
                language="en",
                curriculum_grounded=True,
                provider_mode=settings.ai_provider,
            ),
        ]
    )

    # Seed realistic Grade 11 Roadmap progress too.
    session.add_all(
        [
            RoadmapProgress(
                student_id=student.id,
                grade_number=11,
                subject_code="PHY-11",
                unit_slug="mechanics-11",
                status="in_progress",
                confidence_level=1,
            ),
            RoadmapProgress(
                student_id=student.id,
                grade_number=11,
                subject_code="MATH-11",
                unit_slug="calculus-11",
                status="in_progress",
                confidence_level=2,
            ),
        ]
    )

    # Compute TopicPerformance and LearningRecommendation strictly via the real analytics engine.
    await AnalyticsService(session).recompute_student_analytics(student.id)
    await session.commit()

    token, expires_in = create_access_token(
        user_id=user.id, email=user.email, settings=settings, role=user.role
    )
    return TokenResponse(
        access_token=token,
        expires_in=expires_in,
        user=AuthUserResponse(
            user_id=user.id,
            email=user.email,
            full_name=user.full_name,
            auth_provider="local",
            role=user.role,
        ),
    )
