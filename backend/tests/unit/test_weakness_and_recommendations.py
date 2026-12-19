"""Unit tests for explainable weakness detection and prerequisite-aware recommendations."""

import uuid
from datetime import UTC, datetime, timedelta

from app.domain.analytics.recommendation_engine import TopicMetadata, generate_recommendations
from app.domain.analytics.weakness_detector import AttemptRecord, analyze_topic_attempts


def test_weakness_detection_respects_insufficient_data_and_patterns() -> None:
    now = datetime.now(UTC)
    subj = uuid.uuid4()
    alg_id = uuid.uuid4()
    trig_id = uuid.uuid4()
    diff_id = uuid.uuid4()
    int_id = uuid.uuid4()
    single_id = uuid.uuid4()

    attempts = [
        # Integration: weak (1/4 = 25%), repeated mistake tag
        AttemptRecord(int_id, subj, "easy", True, 1.0, 1.0, None, now),
        AttemptRecord(
            int_id,
            subj,
            "medium",
            False,
            0.0,
            1.0,
            "missing_constant_c",
            now + timedelta(minutes=1),
        ),
        AttemptRecord(
            int_id,
            subj,
            "medium",
            False,
            0.0,
            1.0,
            "missing_constant_c",
            now + timedelta(minutes=2),
        ),
        AttemptRecord(
            int_id, subj, "hard", False, 0.0, 1.0, "u_sub_error", now + timedelta(minutes=3)
        ),
        # Differentiation: strong (2/2 = 100%)
        AttemptRecord(diff_id, subj, "easy", True, 1.0, 1.0, None, now),
        AttemptRecord(diff_id, subj, "medium", True, 1.0, 1.0, None, now + timedelta(minutes=1)),
        # Single attempt topic: MUST be insufficient_data, not weak
        AttemptRecord(single_id, subj, "medium", False, 0.0, 1.0, "careless", now),
    ]

    analyses = analyze_topic_attempts(attempts)
    assert analyses[int_id].mastery_status == "weak"
    assert analyses[int_id].accuracy_percentage == 25.0
    assert analyses[int_id].mistake_patterns == [{"pattern": "missing_constant_c", "count": 2}]
    assert analyses[diff_id].mastery_status == "strong"
    assert analyses[single_id].mastery_status == "insufficient_data"

    catalog = {
        alg_id: TopicMetadata(alg_id, subj, "Algebra", []),
        trig_id: TopicMetadata(trig_id, subj, "Trigonometry", [alg_id]),
        diff_id: TopicMetadata(diff_id, subj, "Differentiation", [alg_id, trig_id]),
        int_id: TopicMetadata(int_id, subj, "Integration", [alg_id, diff_id]),
        single_id: TopicMetadata(single_id, subj, "Vectors", []),
    }
    recs = generate_recommendations(analyses, catalog)
    # Prerequisite Algebra (unattempted) should be recommended ahead of Integration revision.
    assert recs[0].recommendation_type == "review_prerequisite"
    assert recs[0].topic_id == alg_id
    assert recs[0].priority == "high"
    # Repeated pattern surfaced in recommendation reason.
    int_rec = next(r for r in recs if r.topic_id == int_id)
    assert "missing constant c" in int_rec.reason
    assert int_rec.target_difficulty == "easy"
