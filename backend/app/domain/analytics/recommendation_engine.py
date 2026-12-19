"""Transparent rule-based personalized recommendation generator."""

import uuid
from dataclasses import dataclass

from app.domain.analytics.weakness_detector import TopicAnalysis
from app.domain.curriculum.config import (
    DifficultyLevel,
    MasteryStatus,
    RecommendationPriority,
    RecommendationType,
)


@dataclass(frozen=True, slots=True)
class TopicMetadata:
    id: uuid.UUID
    subject_id: uuid.UUID
    title: str
    prerequisite_topic_ids: list[uuid.UUID]
    first_objective_id: uuid.UUID | None = None


@dataclass(frozen=True, slots=True)
class RecommendationDraft:
    subject_id: uuid.UUID
    topic_id: uuid.UUID
    learning_objective_id: uuid.UUID | None
    recommendation_type: str
    priority: str
    priority_score: int
    reason: str
    suggested_activity: str
    target_difficulty: str


def generate_recommendations(
    analyses: dict[uuid.UUID, TopicAnalysis],
    topic_catalog: dict[uuid.UUID, TopicMetadata],
) -> list[RecommendationDraft]:
    """Produce prioritized, actionable recommendations favoring weaknesses and prerequisites."""
    drafts: list[RecommendationDraft] = []
    seen_keys: set[tuple[uuid.UUID, str]] = set()

    def _add(draft: RecommendationDraft) -> None:
        key = (draft.topic_id, draft.recommendation_type)
        if key not in seen_keys:
            seen_keys.add(key)
            drafts.append(draft)

    for topic_id, analysis in analyses.items():
        meta = topic_catalog.get(topic_id)
        if meta is None:
            continue

        if analysis.mastery_status == MasteryStatus.WEAK.value:
            # 1. Check prerequisite topics first.
            weak_prereq_found = False
            for prereq_id in meta.prerequisite_topic_ids:
                prereq_meta = topic_catalog.get(prereq_id)
                prereq_analysis = analyses.get(prereq_id)
                if prereq_meta and (
                    prereq_analysis is None
                    or prereq_analysis.mastery_status == MasteryStatus.WEAK.value
                ):
                    weak_prereq_found = True
                    reason = (
                        f"Your accuracy on '{meta.title}' is {analysis.accuracy_percentage:.1f}% "
                        f"across {analysis.attempts_count} attempt(s), and its prerequisite "
                        f"'{prereq_meta.title}' "
                        + (
                            f"is also weak ({prereq_analysis.accuracy_percentage:.1f}%)."
                            if prereq_analysis
                            else "has not been demonstrated yet."
                        )
                    )
                    _add(
                        RecommendationDraft(
                            subject_id=prereq_meta.subject_id,
                            topic_id=prereq_meta.id,
                            learning_objective_id=prereq_meta.first_objective_id,
                            recommendation_type=RecommendationType.REVIEW_PREREQUISITE.value,
                            priority=RecommendationPriority.HIGH.value,
                            priority_score=95,
                            reason=reason,
                            suggested_activity=(
                                f"Revise '{prereq_meta.title}' in Learn Mode before re-attempting "
                                f"easy practice problems on '{meta.title}'."
                            ),
                            target_difficulty=DifficultyLevel.EASY.value,
                        )
                    )

            pattern_note = ""
            if analysis.mistake_patterns:
                top_pattern = analysis.mistake_patterns[0]["pattern"].replace("_", " ")
                pattern_note = f" Repeated pattern detected: {top_pattern} ({analysis.mistake_patterns[0]['count']}x)."

            _add(
                RecommendationDraft(
                    subject_id=meta.subject_id,
                    topic_id=meta.id,
                    learning_objective_id=meta.first_objective_id,
                    recommendation_type=RecommendationType.REVISE_CONCEPT.value,
                    priority=RecommendationPriority.HIGH.value,
                    priority_score=90 if not weak_prereq_found else 85,
                    reason=(
                        f"Accuracy on '{meta.title}' is {analysis.accuracy_percentage:.1f}% "
                        f"({analysis.correct_count}/{analysis.attempts_count} correct).{pattern_note}"
                    ),
                    suggested_activity=(
                        f"Open a Learn Mode tutoring session on '{meta.title}' to walk through "
                        "core concepts, then complete 4 easy questions."
                    ),
                    target_difficulty=DifficultyLevel.EASY.value,
                )
            )
            continue

        if analysis.mastery_status == MasteryStatus.DEVELOPING.value:
            _add(
                RecommendationDraft(
                    subject_id=meta.subject_id,
                    topic_id=meta.id,
                    learning_objective_id=meta.first_objective_id,
                    recommendation_type=RecommendationType.PRACTICE_QUESTIONS.value,
                    priority=RecommendationPriority.MEDIUM.value,
                    priority_score=65,
                    reason=(
                        f"You are developing mastery in '{meta.title}' "
                        f"({analysis.accuracy_percentage:.1f}% across {analysis.attempts_count} attempts)."
                    ),
                    suggested_activity=(
                        f"Attempt a 5-question medium quiz on '{meta.title}' and review explanations for missed items."
                    ),
                    target_difficulty=DifficultyLevel.MEDIUM.value,
                )
            )
            continue

        if analysis.mastery_status == MasteryStatus.PROFICIENT.value:
            _add(
                RecommendationDraft(
                    subject_id=meta.subject_id,
                    topic_id=meta.id,
                    learning_objective_id=meta.first_objective_id,
                    recommendation_type=RecommendationType.CHAPTER_ASSESSMENT.value,
                    priority=RecommendationPriority.LOW.value,
                    priority_score=40,
                    reason=(
                        f"Solid accuracy on '{meta.title}' ({analysis.accuracy_percentage:.1f}%). "
                        "Mixed exam-oriented practice will help solidify recall."
                    ),
                    suggested_activity=(
                        f"Take a mixed medium/hard practice quiz covering '{meta.title}'."
                    ),
                    target_difficulty=DifficultyLevel.HARD.value,
                )
            )
            continue

        if analysis.mastery_status == MasteryStatus.STRONG.value:
            _add(
                RecommendationDraft(
                    subject_id=meta.subject_id,
                    topic_id=meta.id,
                    learning_objective_id=meta.first_objective_id,
                    recommendation_type=RecommendationType.ADJUST_DIFFICULTY.value,
                    priority=RecommendationPriority.LOW.value,
                    priority_score=25,
                    reason=(
                        f"Strong mastery in '{meta.title}' ({analysis.accuracy_percentage:.1f}%). "
                        "Ready to step up difficulty."
                    ),
                    suggested_activity=(
                        f"Challenge yourself with hard exam-oriented problems on '{meta.title}'."
                    ),
                    target_difficulty=DifficultyLevel.HARD.value,
                )
            )
            continue

        # insufficient_data: invite more evidence rather than guessing a weakness.
        _add(
            RecommendationDraft(
                subject_id=meta.subject_id,
                topic_id=meta.id,
                learning_objective_id=meta.first_objective_id,
                recommendation_type=RecommendationType.PRACTICE_QUESTIONS.value,
                priority=RecommendationPriority.LOW.value,
                priority_score=30,
                reason=(
                    f"Only {analysis.attempts_count} attempt recorded on '{meta.title}'. "
                    "More practice is needed before evaluating mastery reliably."
                ),
                suggested_activity=f"Complete 3 more practice questions on '{meta.title}'.",
                target_difficulty=DifficultyLevel.MEDIUM.value,
            )
        )

    drafts.sort(key=lambda d: d.priority_score, reverse=True)
    return drafts
