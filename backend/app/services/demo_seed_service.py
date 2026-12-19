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


async def create_demo_student_with_progress(
    session: AsyncSession, settings: Settings
) -> TokenResponse:
    """Create a fresh Grade 11 Science demo student populated with real graded quiz history."""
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
