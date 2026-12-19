"""Student analytics service deriving all metrics strictly from stored database records."""

import uuid
from collections import defaultdict

from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.analytics import LearningRecommendation, TopicPerformance
from app.domain.analytics.recommendation_engine import (
    TopicMetadata,
    generate_recommendations,
)
from app.domain.analytics.weakness_detector import AttemptRecord, analyze_topic_attempts
from app.domain.curriculum.config import MasteryStatus
from app.repositories.curriculum_repository import CurriculumRepository
from app.repositories.progress_repository import ProgressRepository
from app.schemas.progress import (
    ProgressOverviewResponse,
    ProgressTimelinePoint,
    SubjectProgressItem,
    TopicProgressItem,
    WeaknessesResponse,
)


def _to_topic_item(
    perf: TopicPerformance, topic_title: str, subject_name: str
) -> TopicProgressItem:
    return TopicProgressItem(
        topic_id=perf.topic_id,
        topic_title=topic_title,
        subject_id=perf.subject_id,
        subject_name=subject_name,
        attempts_count=perf.attempts_count,
        correct_count=perf.correct_count,
        total_score=perf.total_score,
        max_score=perf.max_score,
        accuracy_percentage=perf.accuracy_percentage,
        mastery_status=perf.mastery_status,
        trend=perf.trend,
        difficulty_stats=perf.difficulty_stats_json,
        mistake_patterns=perf.mistake_patterns_json,
        last_assessed_at=perf.last_assessed_at,
    )


class AnalyticsService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.progress = ProgressRepository(session)
        self.curriculum = CurriculumRepository(session)

    async def recompute_student_analytics(self, student_id: uuid.UUID) -> None:
        """Recompute topic performance and refresh pending recommendations after an assessment."""
        rows = await self.progress.list_student_answer_rows(student_id)
        attempts: list[AttemptRecord] = []
        subject_ids: set[uuid.UUID] = set()

        for answer, question, assessment in rows:
            if question.topic_id is None:
                continue
            subject_ids.add(assessment.subject_id)
            attempts.append(
                AttemptRecord(
                    topic_id=question.topic_id,
                    subject_id=assessment.subject_id,
                    difficulty=question.difficulty,
                    is_correct=answer.is_correct,
                    score_awarded=answer.score_awarded,
                    max_points=answer.max_points,
                    misconception_tag=question.misconception_tag,
                    created_at=answer.created_at,
                )
            )

        analyses = analyze_topic_attempts(attempts)

        perf_rows = [
            TopicPerformance(
                student_id=student_id,
                subject_id=analysis.subject_id,
                topic_id=analysis.topic_id,
                attempts_count=analysis.attempts_count,
                correct_count=analysis.correct_count,
                total_score=analysis.total_score,
                max_score=analysis.max_score,
                accuracy_percentage=analysis.accuracy_percentage,
                mastery_status=analysis.mastery_status,
                trend=analysis.trend,
                difficulty_stats_json=analysis.difficulty_stats,
                mistake_patterns_json=analysis.mistake_patterns,
                last_assessed_at=analysis.last_assessed_at,
            )
            for analysis in analyses.values()
        ]
        await self.progress.replace_topic_performances(student_id, perf_rows)

        # Load metadata for analyzed topics AND their prerequisites so prerequisite gaps are detected.
        topic_ids_to_load = set(analyses.keys())
        direct_topics = await self.curriculum.get_topics_by_ids(list(topic_ids_to_load))
        for topic in direct_topics:
            for prereq_str in topic.prerequisite_topic_ids or []:
                try:
                    topic_ids_to_load.add(uuid.UUID(str(prereq_str)))
                except ValueError:
                    continue

        all_topics = await self.curriculum.get_topics_by_ids(list(topic_ids_to_load))
        catalog: dict[uuid.UUID, TopicMetadata] = {}
        for topic in all_topics:
            prereq_uuids: list[uuid.UUID] = []
            for p_str in topic.prerequisite_topic_ids or []:
                try:
                    prereq_uuids.append(uuid.UUID(str(p_str)))
                except ValueError:
                    continue
            first_obj_id = topic.learning_objectives[0].id if topic.learning_objectives else None
            subj_id = topic.chapter.subject_id if topic.chapter else next(iter(subject_ids))
            catalog[topic.id] = TopicMetadata(
                id=topic.id,
                subject_id=subj_id,
                title=topic.title,
                prerequisite_topic_ids=prereq_uuids,
                first_objective_id=first_obj_id,
            )

        rec_drafts = generate_recommendations(analyses, catalog)
        rec_rows = [
            LearningRecommendation(
                student_id=student_id,
                subject_id=draft.subject_id,
                topic_id=draft.topic_id,
                learning_objective_id=draft.learning_objective_id,
                recommendation_type=draft.recommendation_type,
                priority=draft.priority,
                priority_score=draft.priority_score,
                reason=draft.reason,
                suggested_activity=draft.suggested_activity,
                target_difficulty=draft.target_difficulty,
                status="pending",
            )
            for draft in rec_drafts
        ]
        await self.progress.replace_pending_recommendations(student_id, rec_rows)

    async def get_overview(self, student_id: uuid.UUID) -> ProgressOverviewResponse:
        results = await self.progress.list_assessment_results(student_id)
        topic_rows = await self.progress.list_topic_performances(student_id)
        pending_recs = await self.progress.list_recommendations(student_id, status="pending")

        total_completed = len(results)
        total_questions = sum(res.total_questions for res, _ in results)
        total_score = sum(res.total_score for res, _ in results)
        max_score = sum(res.max_score for res, _ in results)
        overall_pct = round((total_score / max_score * 100.0), 2) if max_score > 0 else None

        topic_items = [
            _to_topic_item(perf, topic.title, subject.name) for perf, topic, subject in topic_rows
        ]
        weak = [t for t in topic_items if t.mastery_status == MasteryStatus.WEAK.value]
        strong = [
            t
            for t in topic_items
            if t.mastery_status in (MasteryStatus.STRONG.value, MasteryStatus.PROFICIENT.value)
        ]

        recent = [
            ProgressTimelinePoint(
                assessment_id=assessment.id,
                title=assessment.title,
                percentage=res.percentage,
                submitted_at=assessment.submitted_at or res.created_at,
            )
            for res, assessment in results[-10:]
        ]

        return ProgressOverviewResponse(
            total_assessments_completed=total_completed,
            total_questions_attempted=total_questions,
            overall_accuracy_percentage=overall_pct,
            has_sufficient_data=total_questions >= 2,
            weak_topics=weak,
            strong_topics=strong,
            recent_assessments=recent,
            recommendations_pending=len(pending_recs),
        )

    async def get_subject_progress(self, student_id: uuid.UUID) -> list[SubjectProgressItem]:
        rows = await self.progress.list_student_answer_rows(student_id)
        results = await self.progress.list_assessment_results(student_id)

        subject_ids = {assessment.subject_id for _, _, assessment in rows}
        subjects = await self.curriculum.get_subjects_by_ids(list(subject_ids))
        subject_map = {s.id: s for s in subjects}

        assessment_counts: dict[uuid.UUID, int] = defaultdict(int)
        for _, assessment in results:
            assessment_counts[assessment.subject_id] += 1

        grouped: dict[uuid.UUID, dict] = {}
        for answer, _question, assessment in rows:
            sid = assessment.subject_id
            bucket = grouped.setdefault(
                sid,
                {"attempts": 0, "correct": 0, "score": 0.0, "max_score": 0.0},
            )
            bucket["attempts"] += 1
            bucket["correct"] += 1 if answer.is_correct else 0
            bucket["score"] += answer.score_awarded
            bucket["max_score"] += answer.max_points

        items: list[SubjectProgressItem] = []
        for sid, stats in grouped.items():
            subj = subject_map.get(sid)
            if subj is None:
                continue
            acc = round(
                (stats["score"] / stats["max_score"] * 100.0) if stats["max_score"] > 0 else 0.0, 2
            )
            items.append(
                SubjectProgressItem(
                    subject_id=sid,
                    subject_name=subj.name,
                    subject_code=subj.code,
                    assessments_completed=assessment_counts[sid],
                    questions_attempted=stats["attempts"],
                    correct_count=stats["correct"],
                    total_score=round(stats["score"], 2),
                    max_score=round(stats["max_score"], 2),
                    accuracy_percentage=acc,
                )
            )
        items.sort(key=lambda item: item.accuracy_percentage)
        return items

    async def get_topic_progress(
        self, student_id: uuid.UUID, *, subject_id: uuid.UUID | None = None
    ) -> list[TopicProgressItem]:
        rows = await self.progress.list_topic_performances(student_id, subject_id=subject_id)
        return [_to_topic_item(perf, topic.title, subject.name) for perf, topic, subject in rows]

    async def get_weaknesses(
        self, student_id: uuid.UUID, *, subject_id: uuid.UUID | None = None
    ) -> WeaknessesResponse:
        items = await self.get_topic_progress(student_id, subject_id=subject_id)
        weak = [t for t in items if t.mastery_status == MasteryStatus.WEAK.value]
        developing = [t for t in items if t.mastery_status == MasteryStatus.DEVELOPING.value]
        insufficient = [
            t for t in items if t.mastery_status == MasteryStatus.INSUFFICIENT_DATA.value
        ]

        if not items:
            note = "No assessment attempts recorded yet. Complete an assessment to detect conceptual weaknesses."
        elif weak:
            note = f"Identified {len(weak)} priority weak topic(s) below 60% accuracy with at least 2 attempts."
        elif insufficient and not developing:
            note = "Not enough attempts per topic yet to identify reliable weaknesses. Complete more questions."
        else:
            note = "No critical weak topics (<60%) detected from current assessment evidence."

        return WeaknessesResponse(
            weak_topics=weak,
            developing_topics=developing,
            insufficient_data_topics=insufficient,
            note=note,
        )
