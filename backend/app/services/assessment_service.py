"""Adaptive assessment generation, evaluation, persistence, and analytics trigger service."""

import uuid
from collections import defaultdict
from datetime import UTC, datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.interfaces.llm_provider import (
    DescriptiveEvaluationRequest,
    GeneratedQuestionDTO,
    LLMProvider,
    QuestionGenerationRequest,
)
from app.core.config import Settings
from app.core.exceptions import (
    AIProviderError,
    AIProviderUnavailableError,
    ConflictError,
    ForbiddenError,
    NotFoundError,
    ValidationError,
)
from app.db.models.assessment import (
    AnswerOption,
    Assessment,
    AssessmentResult,
    Question,
    StudentAnswer,
)
from app.db.models.student import Student
from app.domain.assessments.evaluators import (
    clamp_rubric_evaluation,
    evaluate_mcq,
    evaluate_numerical,
    fallback_descriptive_evaluation,
)
from app.domain.assessments.exam_blueprints import (
    SECTION_GROUP_ORDER,
    compute_neb_grade,
    get_exam_blueprint,
    list_exam_blueprints,
)
from app.domain.assessments.validator import validate_generated_question
from app.knowledge.retrieval import KnowledgeRetriever
from app.repositories.assessment_repository import AssessmentRepository
from app.repositories.curriculum_repository import CurriculumRepository
from app.schemas.assessment import (
    AnswerOptionResponse,
    AssessmentGenerateRequest,
    AssessmentHistoryItem,
    AssessmentResponse,
    AssessmentResultResponse,
    AssessmentSubmitRequest,
    BreakdownEntry,
    ExamBlueprintResponse,
    ExamSectionSpecResponse,
    QuestionPublicResponse,
    QuestionReviewedResponse,
)
from app.services.analytics_service import AnalyticsService


def _scale_marking_rubric(rubric: list[dict] | None, target_points: float) -> list[dict] | None:
    if not rubric:
        return None
    raw_sum = sum(float(item.get("points", 0.0) or 0.0) for item in rubric)
    if raw_sum <= 0 or abs(raw_sum - target_points) < 0.01:
        return rubric
    scaled: list[dict] = []
    running = 0.0
    for idx, item in enumerate(rubric):
        if idx == len(rubric) - 1:
            pts = round(max(0.25, target_points - running), 2)
        else:
            pts = round(float(item.get("points", 0.0)) * (target_points / raw_sum), 2)
            running += pts
        scaled.append({**item, "points": pts})
    return scaled


def _align_dto_to_slot(dto: GeneratedQuestionDTO, slot: dict) -> GeneratedQuestionDTO:
    target_pts = float(slot["max_points"])
    return GeneratedQuestionDTO(
        question_type=dto.question_type,
        difficulty=dto.difficulty,
        prompt=dto.prompt,
        topic_name=dto.topic_name,
        expected_answer=dto.expected_answer,
        explanation=dto.explanation,
        options=dto.options,
        given_values=dto.given_values,
        expected_unit=dto.expected_unit,
        marking_rubric=_scale_marking_rubric(dto.marking_rubric, target_pts),
        max_points=target_pts,
        misconception_tag=dto.misconception_tag,
        section_group=slot["section_group"],
        pyq_pattern_tag=dto.pyq_pattern_tag or slot["default_pattern_tag"],
    )


def _serialize_assessment(assessment: Assessment) -> AssessmentResponse:
    submitted = assessment.status == "submitted"
    answers_by_q = {a.question_id: a for a in assessment.answers}

    questions: list[QuestionPublicResponse | QuestionReviewedResponse] = []
    section_agg: dict[str, dict] = defaultdict(
        lambda: {"attempts": 0, "correct": 0, "score": 0.0, "max_score": 0.0}
    )

    for q in assessment.questions:
        opts = [AnswerOptionResponse(label=o.label, text=o.text) for o in q.options]
        if submitted:
            ans = answers_by_q.get(q.id)
            if q.section_group:
                bucket = section_agg[q.section_group]
                bucket["attempts"] += 1
                bucket["correct"] += 1 if (ans and ans.is_correct) else 0
                bucket["score"] += float(ans.score_awarded) if ans else 0.0
                bucket["max_score"] += float(q.max_points)

            questions.append(
                QuestionReviewedResponse(
                    id=q.id,
                    topic_id=q.topic_id,
                    order_index=q.order_index,
                    question_type=q.question_type,
                    difficulty=q.difficulty,
                    prompt=q.prompt,
                    topic_name=q.topic_name,
                    given_values=q.given_values,
                    expected_unit=q.expected_unit,
                    max_points=q.max_points,
                    section_group=q.section_group,
                    pyq_pattern_tag=q.pyq_pattern_tag,
                    options=opts,
                    expected_answer=q.expected_answer,
                    explanation=q.explanation,
                    marking_rubric=q.marking_rubric,
                    submitted_answer=ans.submitted_answer if ans else None,
                    is_correct=ans.is_correct if ans else None,
                    score_awarded=ans.score_awarded if ans else None,
                    evaluation_method=ans.evaluation_method if ans else None,
                    feedback=ans.feedback if ans else None,
                )
            )
        else:
            questions.append(
                QuestionPublicResponse(
                    id=q.id,
                    topic_id=q.topic_id,
                    order_index=q.order_index,
                    question_type=q.question_type,
                    difficulty=q.difficulty,
                    prompt=q.prompt,
                    topic_name=q.topic_name,
                    given_values=q.given_values,
                    expected_unit=q.expected_unit,
                    max_points=q.max_points,
                    section_group=q.section_group,
                    pyq_pattern_tag=q.pyq_pattern_tag,
                    options=opts,
                )
            )

    section_breakdown: list[BreakdownEntry] = [
        BreakdownEntry(
            name=name,
            attempts=s["attempts"],
            correct=s["correct"],
            score=round(s["score"], 2),
            max_score=round(s["max_score"], 2),
            accuracy_percentage=round(
                (s["score"] / s["max_score"] * 100.0) if s["max_score"] > 0 else 0.0, 2
            ),
        )
        for name, s in sorted(
            section_agg.items(), key=lambda kv: SECTION_GROUP_ORDER.get(kv[0], 99)
        )
    ]

    result_resp: AssessmentResultResponse | None = None
    if assessment.result is not None:
        r = assessment.result
        neb_grade, neb_gpa, neb_grade_label = compute_neb_grade(r.percentage)
        result_resp = AssessmentResultResponse(
            id=r.id,
            assessment_id=r.assessment_id,
            total_score=r.total_score,
            max_score=r.max_score,
            percentage=r.percentage,
            correct_count=r.correct_count,
            total_questions=r.total_questions,
            topic_breakdown=[BreakdownEntry(**b) for b in r.topic_breakdown_json],
            difficulty_breakdown=[BreakdownEntry(**b) for b in r.difficulty_breakdown_json],
            section_breakdown=section_breakdown,
            neb_grade=neb_grade,
            neb_gpa=neb_gpa,
            neb_grade_label=neb_grade_label,
            summary_feedback=r.summary_feedback,
            created_at=r.created_at,
        )

    return AssessmentResponse(
        id=assessment.id,
        subject_id=assessment.subject_id,
        chapter_id=assessment.chapter_id,
        topic_id=assessment.topic_id,
        title=assessment.title,
        difficulty=assessment.difficulty,
        status=assessment.status,
        language=assessment.language,
        question_count=assessment.question_count,
        provider_mode=assessment.provider_mode,
        curriculum_grounded=assessment.curriculum_grounded,
        exam_mode=assessment.exam_mode,
        time_limit_minutes=assessment.time_limit_minutes,
        created_at=assessment.created_at,
        submitted_at=assessment.submitted_at,
        questions=questions,
        result=result_resp,
    )


def get_exam_blueprints_payload() -> list[ExamBlueprintResponse]:
    """Return all NEB / SEE / Old is Gold exam blueprints for API discovery."""
    return [
        ExamBlueprintResponse(
            mode=bp.mode,
            name=bp.name,
            short_label=bp.short_label,
            badge=bp.badge,
            description=bp.description,
            target_grades=bp.target_grades,
            duration_minutes=bp.duration_minutes,
            full_marks=bp.full_marks,
            pass_marks=bp.pass_marks,
            pass_percentage=bp.pass_percentage,
            total_questions=bp.total_questions,
            sections=[
                ExamSectionSpecResponse(
                    group_code=s.group_code,
                    group_label=s.group_label,
                    title=s.title,
                    question_count=s.question_count,
                    marks_per_question=s.marks_per_question,
                    section_total_marks=s.section_total_marks,
                    question_type=s.question_type,
                    pattern_guidance=s.pattern_guidance,
                )
                for s in bp.sections
            ],
        )
        for bp in list_exam_blueprints()
    ]


class AssessmentService:
    def __init__(self, session: AsyncSession, provider: LLMProvider, settings: Settings) -> None:
        self.session = session
        self.provider = provider
        self.settings = settings
        self.assessments = AssessmentRepository(session)
        self.curriculum = CurriculumRepository(session)
        self.retriever = KnowledgeRetriever(session, provider, settings)
        self.analytics = AnalyticsService(session)

    async def generate_assessment(
        self, student: Student, payload: AssessmentGenerateRequest
    ) -> AssessmentResponse:
        subject = await self.curriculum.get_subject_by_id(payload.subject_id)
        if subject is None:
            raise NotFoundError("Selected subject not found.")

        chapter_title: str | None = None
        topic_title: str | None = None
        learning_objective_text: str | None = None
        learning_objective_id: uuid.UUID | None = None
        resolved_chapter_id = payload.chapter_id

        if payload.chapter_id is not None:
            chapter = await self.curriculum.get_chapter_by_id(payload.chapter_id)
            if chapter is None:
                raise NotFoundError("Selected chapter not found.")
            if chapter.subject_id != subject.id:
                raise ValidationError("Selected chapter does not belong to the selected subject.")
            chapter_title = chapter.title

        if payload.topic_id is not None:
            topic = await self.curriculum.get_topic_by_id(payload.topic_id)
            if topic is None:
                raise NotFoundError("Selected topic not found.")
            if topic.chapter is not None and topic.chapter.subject_id != subject.id:
                raise ValidationError("Selected topic does not belong to the selected subject.")
            topic_title = topic.title
            if topic.chapter is not None:
                chapter_title = topic.chapter.title
                resolved_chapter_id = topic.chapter_id
            if topic.learning_objectives:
                learning_objective_id = topic.learning_objectives[0].id
                learning_objective_text = topic.learning_objectives[0].statement

        language = payload.language.value if payload.language else student.preferred_language
        rag_query = " ".join(part for part in [subject.name, chapter_title, topic_title] if part)
        chunks = await self.retriever.retrieve(
            query=rag_query,
            grade_id=student.grade_id,
            subject_id=subject.id,
            stream=student.stream,
            language=language,
        )

        blueprint = get_exam_blueprint(payload.exam_mode.value)
        section_slots = blueprint.expand_slots() if blueprint else []
        effective_count = blueprint.total_questions if blueprint else payload.question_count
        effective_types = (
            list(dict.fromkeys(sec.question_type for sec in blueprint.sections))
            if blueprint
            else [qt.value for qt in payload.question_types]
        )

        gen_req = QuestionGenerationRequest(
            grade_number=student.grade.grade_number,
            grade_name=student.grade.name,
            stream=student.stream,
            subject_name=subject.name,
            chapter_title=chapter_title,
            topic_title=topic_title,
            learning_objective=learning_objective_text,
            difficulty=payload.difficulty.value,
            question_types=effective_types,
            question_count=effective_count,
            language=language,
            retrieved_chunks=chunks,
            exam_mode=payload.exam_mode.value,
            pyq_pattern_focus=payload.pyq_pattern_focus.value,
            section_slots=section_slots,
        )

        raw_questions = await self.provider.generate_questions(gen_req)
        if blueprint and section_slots:
            aligned: list[GeneratedQuestionDTO] = []
            for idx, dto in enumerate(raw_questions[: len(section_slots)]):
                aligned.append(_align_dto_to_slot(dto, section_slots[idx]))
            validated = [validate_generated_question(dto) for dto in aligned]
        else:
            validated = [validate_generated_question(dto) for dto in raw_questions]

        default_title = (
            f"{subject.name} — {blueprint.name} ({blueprint.full_marks:g} Marks)"
            if blueprint
            else f"{subject.name} — {topic_title or chapter_title or 'Practice'} Quiz ({payload.difficulty.value.title()})"
        )
        assessment = Assessment(
            student_id=student.id,
            subject_id=subject.id,
            chapter_id=resolved_chapter_id,
            topic_id=payload.topic_id,
            title=payload.title or default_title,
            difficulty=payload.difficulty.value,
            status="generated",
            language=language,
            question_count=len(validated),
            provider_mode=self.provider.provider_mode,
            curriculum_grounded=bool(chunks),
            exam_mode=payload.exam_mode.value,
            time_limit_minutes=blueprint.duration_minutes if blueprint else None,
        )
        await self.assessments.create_assessment(assessment)

        for idx, dto in enumerate(validated):
            question = Question(
                assessment_id=assessment.id,
                topic_id=payload.topic_id,
                learning_objective_id=learning_objective_id,
                order_index=idx,
                question_type=dto.question_type,
                difficulty=dto.difficulty,
                prompt=dto.prompt,
                topic_name=dto.topic_name,
                given_values=dto.given_values,
                expected_answer=dto.expected_answer.strip().upper()
                if dto.question_type == "mcq"
                else dto.expected_answer.strip(),
                expected_unit=dto.expected_unit,
                explanation=dto.explanation,
                marking_rubric=dto.marking_rubric,
                max_points=dto.max_points,
                misconception_tag=dto.misconception_tag,
                section_group=dto.section_group,
                pyq_pattern_tag=dto.pyq_pattern_tag,
            )
            options = [
                AnswerOption(
                    label=opt.label.strip().upper(),
                    text=opt.text.strip(),
                    is_correct=(opt.label.strip().upper() == dto.expected_answer.strip().upper()),
                )
                for opt in dto.options
            ]
            await self.assessments.add_question_with_options(question, options)

        await self.session.commit()
        refreshed = await self.assessments.get_by_id(assessment.id)
        assert refreshed is not None
        return _serialize_assessment(refreshed)

    async def submit_assessment(
        self,
        student: Student,
        assessment_id: uuid.UUID,
        payload: AssessmentSubmitRequest,
    ) -> AssessmentResponse:
        assessment = await self.assessments.get_by_id(assessment_id)
        if assessment is None:
            raise NotFoundError("Assessment not found.")
        if assessment.student_id != student.id:
            raise ForbiddenError("You do not have access to this assessment.")
        if assessment.status == "submitted":
            raise ConflictError("This assessment has already been submitted.")

        questions_by_id = {q.id: q for q in assessment.questions}
        submitted_map: dict[uuid.UUID, tuple[str, int | None]] = {}
        for item in payload.answers:
            if item.question_id not in questions_by_id:
                raise ValidationError(
                    "Submission contains a question ID that does not belong to this assessment.",
                    details={"question_id": str(item.question_id)},
                )
            if item.question_id in submitted_map:
                raise ValidationError(
                    "Duplicate answer submitted for the same question.",
                    details={"question_id": str(item.question_id)},
                )
            submitted_map[item.question_id] = (item.answer, item.time_taken_seconds)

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

        for question in assessment.questions:
            submitted_text, time_taken = submitted_map.get(question.id, ("", None))
            if not submitted_text.strip():
                outcome_is_correct = False
                outcome_score = 0.0
                outcome_method = "unanswered"
                outcome_feedback = f"No answer submitted. {question.explanation}"
            elif question.question_type == "mcq":
                outcome = evaluate_mcq(question, submitted_text)
                outcome_is_correct = outcome.is_correct
                outcome_score = outcome.score_awarded
                outcome_method = outcome.evaluation_method
                outcome_feedback = outcome.feedback
            elif question.question_type == "numerical":
                outcome = evaluate_numerical(question, submitted_text)
                outcome_is_correct = outcome.is_correct
                outcome_score = outcome.score_awarded
                outcome_method = outcome.evaluation_method
                outcome_feedback = outcome.feedback
            else:
                try:
                    ai_eval = await self.provider.evaluate_descriptive_answer(
                        DescriptiveEvaluationRequest(
                            question_prompt=question.prompt,
                            expected_answer=question.expected_answer,
                            student_answer=submitted_text,
                            marking_rubric=question.marking_rubric or [],
                            max_points=question.max_points,
                            language=assessment.language,
                        )
                    )
                    outcome = clamp_rubric_evaluation(
                        raw_score=ai_eval.score_awarded,
                        max_points=question.max_points,
                        feedback=ai_eval.feedback,
                        provider_mode=ai_eval.provider_mode,
                    )
                except (AIProviderError, AIProviderUnavailableError):
                    outcome = fallback_descriptive_evaluation(question, submitted_text)

                outcome_is_correct = outcome.is_correct
                outcome_score = outcome.score_awarded
                outcome_method = outcome.evaluation_method
                outcome_feedback = outcome.feedback

            total_score += outcome_score
            max_score += question.max_points
            correct_count += 1 if outcome_is_correct else 0

            t_bucket = topic_stats[question.topic_name]
            t_bucket["attempts"] += 1
            t_bucket["correct"] += 1 if outcome_is_correct else 0
            t_bucket["score"] += outcome_score
            t_bucket["max_score"] += question.max_points

            d_bucket = diff_stats[question.difficulty]
            d_bucket["attempts"] += 1
            d_bucket["correct"] += 1 if outcome_is_correct else 0
            d_bucket["score"] += outcome_score
            d_bucket["max_score"] += question.max_points

            answer_rows.append(
                StudentAnswer(
                    assessment_id=assessment.id,
                    question_id=question.id,
                    student_id=student.id,
                    submitted_answer=submitted_text,
                    is_correct=outcome_is_correct,
                    score_awarded=round(outcome_score, 2),
                    max_points=question.max_points,
                    time_taken_seconds=time_taken,
                    evaluation_method=outcome_method,
                    feedback=outcome_feedback,
                )
            )

        percentage = round((total_score / max_score * 100.0) if max_score > 0 else 0.0, 2)
        topic_breakdown = [
            {
                "name": name,
                "attempts": s["attempts"],
                "correct": s["correct"],
                "score": round(s["score"], 2),
                "max_score": round(s["max_score"], 2),
                "accuracy_percentage": round(
                    (s["score"] / s["max_score"] * 100.0) if s["max_score"] > 0 else 0.0, 2
                ),
            }
            for name, s in topic_stats.items()
        ]
        diff_breakdown = [
            {
                "name": name,
                "attempts": s["attempts"],
                "correct": s["correct"],
                "score": round(s["score"], 2),
                "max_score": round(s["max_score"], 2),
                "accuracy_percentage": round(
                    (s["score"] / s["max_score"] * 100.0) if s["max_score"] > 0 else 0.0, 2
                ),
            }
            for name, s in diff_stats.items()
        ]

        summary_feedback = (
            f"You scored {round(total_score, 2)}/{round(max_score, 2)} ({percentage}%). "
            + (
                "Great work! Try harder exam-oriented questions next."
                if percentage >= 85
                else "Solid progress — review missed explanations and retry weak topics."
                if percentage >= 60
                else "Focus on strengthening core concepts in Learn Mode before retaking a quiz."
            )
        )

        result = AssessmentResult(
            assessment_id=assessment.id,
            student_id=student.id,
            total_score=round(total_score, 2),
            max_score=round(max_score, 2),
            percentage=percentage,
            correct_count=correct_count,
            total_questions=len(assessment.questions),
            topic_breakdown_json=topic_breakdown,
            difficulty_breakdown_json=diff_breakdown,
            summary_feedback=summary_feedback,
        )

        assessment.status = "submitted"
        assessment.submitted_at = datetime.now(UTC)
        await self.assessments.add_answers_and_result(answer_rows, result)
        await self.analytics.recompute_student_analytics(student.id)
        await self.session.commit()

        refreshed = await self.assessments.get_by_id(assessment.id)
        assert refreshed is not None
        return _serialize_assessment(refreshed)

    async def get_assessment(
        self, student: Student, assessment_id: uuid.UUID
    ) -> AssessmentResponse:
        assessment = await self.assessments.get_by_id(assessment_id)
        if assessment is None:
            raise NotFoundError("Assessment not found.")
        if assessment.student_id != student.id:
            raise ForbiddenError("You do not have access to this assessment.")
        return _serialize_assessment(assessment)

    async def list_history(
        self,
        student: Student,
        *,
        subject_id: uuid.UUID | None = None,
        limit: int = 20,
        offset: int = 0,
    ) -> list[AssessmentHistoryItem]:
        rows = await self.assessments.list_for_student(
            student.id, subject_id=subject_id, limit=limit, offset=offset
        )
        return [
            AssessmentHistoryItem(
                id=a.id,
                subject_id=a.subject_id,
                chapter_id=a.chapter_id,
                topic_id=a.topic_id,
                title=a.title,
                difficulty=a.difficulty,
                status=a.status,
                question_count=a.question_count,
                exam_mode=a.exam_mode,
                time_limit_minutes=a.time_limit_minutes,
                percentage=a.result.percentage if a.result else None,
                total_score=a.result.total_score if a.result else None,
                max_score=a.result.max_score if a.result else None,
                created_at=a.created_at,
                submitted_at=a.submitted_at,
            )
            for a in rows
        ]
