"""Service fusing NEB curriculum blueprints with persisted progress and live analytics."""

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.interfaces.llm_provider import LLMProvider, TutorPromptRequest
from app.core.exceptions import NotFoundError, ValidationError
from app.db.models.analytics import TopicPerformance
from app.db.models.curriculum import CurriculumGrade, Subject, Topic
from app.db.models.roadmap import RoadmapProgress
from app.db.models.student import Student
from app.domain.curriculum.config import MasteryStatus, TutoringMode
from app.domain.roadmap.blueprints import (
    SUPPORTED_ROADMAP_GRADES,
    SubjectRoadmapBlueprint,
    build_adaptive_phase_windows,
    compute_unit_effective_mastery,
    compute_unit_roi_score,
    find_subject_blueprint,
    get_grade_blueprints,
)
from app.repositories.roadmap_repository import RoadmapRepository
from app.schemas.roadmap import (
    ActiveSubjectRoadmapResponse,
    ExamSectionSlotResponse,
    HighestRoiActionResponse,
    PhaseWindowResponse,
    RoadmapResponse,
    RoadmapStatus,
    RoadmapStrategyRequest,
    RoadmapStrategyResponse,
    RoadmapUnitResponse,
    RoadmapUnitUpdateRequest,
    RoadmapUnitUpdateResponse,
    SubjectTabSummaryResponse,
)
from app.services.student_service import StudentService


class RoadmapService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = RoadmapRepository(session)

    async def _load_subject_id_map(self, grade_number: int) -> dict[str, str]:
        stmt = (
            select(Subject.code, Subject.id)
            .join(CurriculumGrade, Subject.grade_id == CurriculumGrade.id)
            .where(CurriculumGrade.grade_number == grade_number)
        )
        rows = (await self.session.execute(stmt)).all()
        return {code: str(sid) for code, sid in rows}

    async def _load_topic_performance_by_slug(
        self, student_id: uuid.UUID
    ) -> dict[str, TopicPerformance]:
        stmt = (
            select(Topic.slug, TopicPerformance)
            .join(Topic, TopicPerformance.topic_id == Topic.id)
            .where(TopicPerformance.student_id == student_id)
        )
        rows = (await self.session.execute(stmt)).all()
        return {slug: perf for slug, perf in rows}

    def _build_unit_responses(
        self,
        bp: SubjectRoadmapBlueprint,
        *,
        subject_id: str | None,
        progress_map: dict[tuple[str, str], RoadmapProgress],
        perf_by_slug: dict[str, TopicPerformance],
    ) -> list[RoadmapUnitResponse]:
        units_out: list[RoadmapUnitResponse] = []
        for unit in bp.units:
            prog = progress_map.get((bp.subject_code, unit.unit_slug))
            status_val: RoadmapStatus = (
                prog.status if prog is not None else "not_started"
            )  # type: ignore[assignment]
            conf = prog.confidence_level if prog is not None else 1

            # Aggregate real quiz performance across any matching seeded topic slugs.
            matched_perfs = [
                perf_by_slug[slug]
                for slug in unit.matching_topic_slugs
                if slug in perf_by_slug and perf_by_slug[slug].questions_attempted > 0
            ]
            quiz_attempts = sum(p.questions_attempted for p in matched_perfs)
            if quiz_attempts > 0:
                total_correct = sum(p.questions_correct for p in matched_perfs)
                quiz_accuracy: float | None = round((total_correct / quiz_attempts) * 100.0, 1)
                is_weak = any(
                    p.mastery_status in (MasteryStatus.WEAK, MasteryStatus.DEVELOPING)
                    or p.accuracy_percentage < 60.0
                    for p in matched_perfs
                )
            else:
                quiz_accuracy = None
                is_weak = False

            eff_mastery = compute_unit_effective_mastery(
                status=status_val,
                quiz_accuracy=quiz_accuracy,
            )
            roi = compute_unit_roi_score(
                marks_weight=unit.marks_weight,
                effective_mastery=eff_mastery,
                is_weak_in_quizzes=is_weak,
            )
            units_out.append(
                RoadmapUnitResponse(
                    unit_slug=unit.unit_slug,
                    subject_code=bp.subject_code,
                    title=unit.title,
                    phase=unit.phase,
                    marks_weight=unit.marks_weight,
                    teaching_hours=unit.teaching_hours,
                    priority_tier=unit.priority_tier,
                    paper_slots=unit.paper_slots,
                    chapters=list(unit.chapters),
                    must_know_focus=list(unit.must_know_focus),
                    examiner_traps=list(unit.examiner_traps),
                    visual_lab_available=unit.visual_lab_available,
                    tutor_prompt_seed=unit.tutor_prompt_seed,
                    subject_id=subject_id,
                    status=status_val,
                    confidence_level=conf,
                    notes=prog.notes if prog is not None else None,
                    quiz_accuracy=quiz_accuracy,
                    quiz_attempts=quiz_attempts,
                    is_weak_in_quizzes=is_weak,
                    effective_mastery_pct=round(eff_mastery * 100.0, 1),
                    roi_score=roi,
                    updated_at=prog.updated_at if prog is not None else None,
                )
            )
        return units_out

    def _compute_subject_metrics(
        self, bp: SubjectRoadmapBlueprint, units: list[RoadmapUnitResponse]
    ) -> tuple[float, float, int]:
        total_weight = sum(u.marks_weight for u in units) or bp.theory_full_marks
        earned_marks = sum(u.marks_weight * (u.effective_mastery_pct / 100.0) for u in units)
        readiness_pct = round((earned_marks / total_weight) * 100.0, 1) if total_weight > 0 else 0.0
        estimated_marks = round(earned_marks, 1)
        mastered_count = sum(1 for u in units if u.status == "mastered")
        return readiness_pct, estimated_marks, mastered_count

    async def get_roadmap(
        self,
        student: Student,
        *,
        grade_number: int | None = None,
        subject_code: str | None = None,
        days_left: int = 30,
    ) -> RoadmapResponse:
        student_grade = student.grade.grade_number if student.grade else 11
        target_grade = grade_number if grade_number is not None else student_grade
        if target_grade not in SUPPORTED_ROADMAP_GRADES:
            target_grade = 12 if target_grade > 11 else 10

        blueprints = get_grade_blueprints(target_grade)
        subject_ids = await self._load_subject_id_map(target_grade)
        progress_rows = await self.repo.list_for_student_grade(
            student_id=student.id, grade_number=target_grade
        )
        progress_map = {(row.subject_code, row.unit_slug): row for row in progress_rows}
        perf_by_slug = await self._load_topic_performance_by_slug(student.id)

        subject_tabs: list[SubjectTabSummaryResponse] = []
        units_by_subject: dict[str, list[RoadmapUnitResponse]] = {}
        all_candidates: list[tuple[SubjectRoadmapBlueprint, RoadmapUnitResponse]] = []

        total_weight_all = 0.0
        total_earned_all = 0.0
        total_mastered = 0
        total_units = 0

        for bp in blueprints:
            sid = subject_ids.get(bp.subject_code)
            unit_resps = self._build_unit_responses(
                bp,
                subject_id=sid,
                progress_map=progress_map,
                perf_by_slug=perf_by_slug,
            )
            units_by_subject[bp.subject_code] = unit_resps
            readiness_pct, est_marks, mastered_cnt = self._compute_subject_metrics(bp, unit_resps)

            subject_tabs.append(
                SubjectTabSummaryResponse(
                    subject_code=bp.subject_code,
                    subject_name=bp.subject_name,
                    subject_id=sid,
                    theory_full_marks=bp.theory_full_marks,
                    practical_full_marks=bp.practical_full_marks,
                    theory_pass_marks=bp.theory_pass_marks,
                    exam_duration_minutes=bp.exam_duration_minutes,
                    readiness_pct=readiness_pct,
                    estimated_theory_marks=est_marks,
                    units_mastered=mastered_cnt,
                    total_units=len(unit_resps),
                )
            )
            total_weight_all += sum(u.marks_weight for u in unit_resps)
            total_earned_all += est_marks
            total_mastered += mastered_cnt
            total_units += len(unit_resps)
            for u in unit_resps:
                all_candidates.append((bp, u))

        overall_readiness_pct = (
            round((total_earned_all / total_weight_all) * 100.0, 1) if total_weight_all > 0 else 0.0
        )

        # Pick active subject: requested code -> first blueprint.
        active_bp = blueprints[0]
        if subject_code:
            found = find_subject_blueprint(target_grade, subject_code)
            if found is None:
                raise NotFoundError(
                    f"Subject '{subject_code}' is not in the Grade {target_grade} roadmap."
                )
            active_bp = found

        active_units = units_by_subject[active_bp.subject_code]
        active_readiness, active_est_marks, _ = self._compute_subject_metrics(
            active_bp, active_units
        )

        # Highest-ROI next unit across active subject (prioritizing active subject first).
        active_unfinished = [u for u in active_units if u.status != "mastered"]
        if active_unfinished:
            best_unit = max(active_unfinished, key=lambda u: (u.roi_score, u.marks_weight))
            best_bp = active_bp
        else:
            remaining_all = [(bp, u) for bp, u in all_candidates if u.status != "mastered"]
            if remaining_all:
                best_bp, best_unit = max(
                    remaining_all, key=lambda pair: (pair[1].roi_score, pair[1].marks_weight)
                )
            else:
                best_bp, best_unit = active_bp, active_units[0]

        if best_unit.is_weak_in_quizzes and best_unit.quiz_accuracy is not None:
            reason = (
                f"Worth {best_unit.marks_weight:g}/{best_bp.theory_full_marks:g} marks and currently "
                f"at {best_unit.quiz_accuracy:.0f}% quiz accuracy — fixing this unlocks the fastest score jump."
            )
        elif best_unit.status == "not_started":
            reason = (
                f"Carries {best_unit.marks_weight:g}/{best_bp.theory_full_marks:g} theory marks "
                f"({best_unit.paper_slots}) and hasn't been started yet."
            )
        else:
            reason = (
                f"High-yield {best_unit.marks_weight:g}-mark unit ({best_unit.effective_mastery_pct:.0f}% ready) — "
                "push this to Mastered for strong board-exam margin."
            )

        highest_roi = HighestRoiActionResponse(
            subject_code=best_bp.subject_code,
            subject_name=best_bp.subject_name,
            subject_id=subject_ids.get(best_bp.subject_code),
            unit_slug=best_unit.unit_slug,
            unit_title=best_unit.title,
            marks_weight=best_unit.marks_weight,
            roi_score=best_unit.roi_score,
            reason=reason,
            tutor_prompt_seed=best_unit.tutor_prompt_seed,
            visual_lab_available=best_unit.visual_lab_available,
        )

        phases = [
            PhaseWindowResponse(
                phase_number=p.phase_number,
                title=p.title,
                subtitle=p.subtitle,
                day_start=p.day_start,
                day_end=p.day_end,
                focus_badge=p.focus_badge,
            )
            for p in build_adaptive_phase_windows(days_left)
        ]

        active_subject_resp = ActiveSubjectRoadmapResponse(
            subject_code=active_bp.subject_code,
            subject_name=active_bp.subject_name,
            subject_id=subject_ids.get(active_bp.subject_code),
            board_exam_name=active_bp.board_exam_name,
            theory_full_marks=active_bp.theory_full_marks,
            practical_full_marks=active_bp.practical_full_marks,
            theory_pass_marks=active_bp.theory_pass_marks,
            exam_duration_minutes=active_bp.exam_duration_minutes,
            exam_hall_tip=active_bp.exam_hall_tip,
            paper_groups=[
                ExamSectionSlotResponse(
                    group_label=g.group_label,
                    title=g.title,
                    question_count=g.question_count,
                    marks_each=g.marks_each,
                    total_marks=g.total_marks,
                    recommended_minutes=g.recommended_minutes,
                )
                for g in active_bp.paper_groups
            ],
            readiness_pct=active_readiness,
            estimated_theory_marks=active_est_marks,
            pass_safe=active_est_marks >= active_bp.theory_pass_marks,
            units=active_units,
        )

        return RoadmapResponse(
            grade_number=target_grade,
            student_grade_number=student_grade,
            is_preview_grade=target_grade != student_grade,
            supported_grades=list(SUPPORTED_ROADMAP_GRADES),
            days_left=days_left,
            overall_readiness_pct=overall_readiness_pct,
            total_units_mastered=total_mastered,
            total_units=total_units,
            phases=phases,
            highest_roi_next=highest_roi,
            subjects=subject_tabs,
            active_subject=active_subject_resp,
        )

    async def update_unit_progress(
        self,
        student: Student,
        *,
        subject_code: str,
        unit_slug: str,
        payload: RoadmapUnitUpdateRequest,
    ) -> RoadmapUnitUpdateResponse:
        bp = find_subject_blueprint(payload.grade_number, subject_code)
        if bp is None:
            raise NotFoundError(
                f"Subject '{subject_code}' was not found for Grade {payload.grade_number}."
            )
        if not any(u.unit_slug == unit_slug for u in bp.units):
            raise NotFoundError(
                f"Unit '{unit_slug}' was not found in {bp.subject_code}."
            )

        await self.repo.upsert_unit_progress(
            student_id=student.id,
            grade_number=payload.grade_number,
            subject_code=bp.subject_code,
            unit_slug=unit_slug,
            status=payload.status,
            confidence_level=payload.confidence_level,
            notes=payload.notes,
        )

        refreshed = await self.get_roadmap(
            student,
            grade_number=payload.grade_number,
            subject_code=bp.subject_code,
        )
        updated_unit = next(u for u in refreshed.active_subject.units if u.unit_slug == unit_slug)
        return RoadmapUnitUpdateResponse(
            unit=updated_unit,
            subject_readiness_pct=refreshed.active_subject.readiness_pct,
            subject_estimated_marks=refreshed.active_subject.estimated_theory_marks,
            overall_readiness_pct=refreshed.overall_readiness_pct,
        )

    async def generate_ai_strategy(
        self,
        student: Student,
        *,
        payload: RoadmapStrategyRequest,
        provider: LLMProvider,
    ) -> RoadmapStrategyResponse:
        resolved_lang = payload.language or student.preferred_language
        if resolved_lang not in ("en", "ne", "ne_roman", "mixed"):
            raise ValidationError("Invalid language. Allowed values: en, ne, ne_roman, mixed.")

        roadmap = await self.get_roadmap(
            student,
            grade_number=payload.grade_number,
            subject_code=payload.subject_code,
            days_left=payload.days_left,
        )
        subj = roadmap.active_subject
        ranked_units = sorted(subj.units, key=lambda u: (-u.roi_score, -u.marks_weight))
        priority_units = [u.title for u in ranked_units[:3]]

        unit_lines = "\n".join(
            f"- {u.title} ({u.marks_weight:g}/{subj.theory_full_marks:g} marks, status={u.status}, "
            f"readiness={u.effective_mastery_pct:.0f}%, quiz_acc={u.quiz_accuracy if u.quiz_accuracy is not None else 'untested'})"
            for u in ranked_units
        )
        prompt = (
            f"Create a sharp, practical 7-day NEB exam action plan for Grade {roadmap.grade_number} "
            f"{subj.subject_name} ({subj.board_exam_name}, {subj.theory_full_marks:g} theory marks, "
            f"pass mark {subj.theory_pass_marks:g}, {payload.days_left} days left until exam).\n"
            f"Current estimated readiness: {subj.estimated_theory_marks:g}/{subj.theory_full_marks:g} marks ({subj.readiness_pct:.0f}%).\n"
            f"Units ranked by highest exam ROI:\n{unit_lines}\n\n"
            "Give a concrete Day 1 to Day 7 study game plan focusing on the highest-ROI units, "
            "naming the exact derivations/numericals/reactions to drill each day, plus 2 exam-hall "
            "time-management tips for Group A, B, and C. Do not invent past-paper years."
        )

        ctx = StudentService.build_learning_context(
            student,
            weak_topics=[u.title for u in ranked_units if u.is_weak_in_quizzes],
            active_subject=subj.subject_name,
        )
        result = await provider.generate_tutor_response(
            TutorPromptRequest(
                student_context=ctx,
                question=prompt,
                mode=TutoringMode.SOLVE,
                language=resolved_lang,
            )
        )
        return RoadmapStrategyResponse(
            grade_number=roadmap.grade_number,
            subject_code=subj.subject_code,
            subject_name=subj.subject_name,
            days_left=payload.days_left,
            language=resolved_lang,
            strategy_markdown=result.answer,
            priority_units=priority_units,
            provider_mode=result.provider_mode,
            model_name=result.model_name,
        )
