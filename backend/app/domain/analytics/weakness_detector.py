"""Explainable rule-based weakness detection derived strictly from persisted answer history."""

import uuid
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from datetime import datetime

from app.domain.curriculum.config import MasteryStatus

MIN_ATTEMPTS_FOR_MASTERY = 2
MIN_OCCURRENCES_FOR_PATTERN = 2


@dataclass(frozen=True, slots=True)
class AttemptRecord:
    topic_id: uuid.UUID
    subject_id: uuid.UUID
    difficulty: str
    is_correct: bool
    score_awarded: float
    max_points: float
    misconception_tag: str | None
    created_at: datetime


@dataclass(frozen=True, slots=True)
class TopicAnalysis:
    topic_id: uuid.UUID
    subject_id: uuid.UUID
    attempts_count: int
    correct_count: int
    total_score: float
    max_score: float
    accuracy_percentage: float
    mastery_status: str
    trend: str
    difficulty_stats: dict[str, dict]
    mistake_patterns: list[dict] = field(default_factory=list)
    last_assessed_at: datetime | None = None


def classify_mastery(attempts_count: int, accuracy_pct: float) -> str:
    """Avoid over-claiming weakness or mastery from fewer than 2 attempts."""
    if attempts_count < MIN_ATTEMPTS_FOR_MASTERY:
        return MasteryStatus.INSUFFICIENT_DATA.value
    if accuracy_pct < 60.0:
        return MasteryStatus.WEAK.value
    if accuracy_pct < 75.0:
        return MasteryStatus.DEVELOPING.value
    if accuracy_pct < 90.0:
        return MasteryStatus.PROFICIENT.value
    return MasteryStatus.STRONG.value


def detect_trend(ordered_records: list[AttemptRecord]) -> str:
    """Compare earlier half vs recent half accuracy when >= 4 attempts exist."""
    if len(ordered_records) < 4:
        return "insufficient_data"
    mid = len(ordered_records) // 2
    earlier = ordered_records[:mid]
    recent = ordered_records[mid:]
    earlier_pct = (
        sum(r.score_awarded for r in earlier) / max(0.001, sum(r.max_points for r in earlier)) * 100
    )
    recent_pct = (
        sum(r.score_awarded for r in recent) / max(0.001, sum(r.max_points for r in recent)) * 100
    )
    delta = recent_pct - earlier_pct
    if delta >= 10.0:
        return "improving"
    if delta <= -10.0:
        return "declining"
    return "stable"


def analyze_topic_attempts(attempts: list[AttemptRecord]) -> dict[uuid.UUID, TopicAnalysis]:
    """Aggregate student answer history into explainable per-topic performance analytics."""
    grouped: dict[uuid.UUID, list[AttemptRecord]] = defaultdict(list)
    for rec in attempts:
        grouped[rec.topic_id].append(rec)

    analyses: dict[uuid.UUID, TopicAnalysis] = {}
    for topic_id, records in grouped.items():
        ordered = sorted(records, key=lambda r: r.created_at)
        attempts_count = len(ordered)
        correct_count = sum(1 for r in ordered if r.is_correct)
        total_score = round(sum(r.score_awarded for r in ordered), 2)
        max_score = round(sum(r.max_points for r in ordered), 2)
        accuracy = round((total_score / max_score * 100.0) if max_score > 0 else 0.0, 2)

        diff_buckets: dict[str, dict] = {}
        for diff in ("easy", "medium", "hard"):
            d_recs = [r for r in ordered if r.difficulty == diff]
            if not d_recs:
                continue
            d_score = sum(r.score_awarded for r in d_recs)
            d_max = sum(r.max_points for r in d_recs)
            diff_buckets[diff] = {
                "attempts": len(d_recs),
                "correct": sum(1 for r in d_recs if r.is_correct),
                "accuracy_percentage": round((d_score / d_max * 100.0) if d_max > 0 else 0.0, 2),
            }

        # Only report specific misconception patterns when observed >= 2 times.
        mistake_counter = Counter(
            r.misconception_tag for r in ordered if not r.is_correct and r.misconception_tag
        )
        mistake_patterns = [
            {"pattern": tag, "count": count}
            for tag, count in mistake_counter.most_common()
            if count >= MIN_OCCURRENCES_FOR_PATTERN
        ]

        analyses[topic_id] = TopicAnalysis(
            topic_id=topic_id,
            subject_id=ordered[-1].subject_id,
            attempts_count=attempts_count,
            correct_count=correct_count,
            total_score=total_score,
            max_score=max_score,
            accuracy_percentage=accuracy,
            mastery_status=classify_mastery(attempts_count, accuracy),
            trend=detect_trend(ordered),
            difficulty_stats=diff_buckets,
            mistake_patterns=mistake_patterns,
            last_assessed_at=ordered[-1].created_at,
        )

    return analyses
