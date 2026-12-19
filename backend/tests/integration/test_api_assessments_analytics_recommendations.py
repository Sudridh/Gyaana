"""Integration tests for assessments, submission guards, analytics, and recommendations."""

import uuid

import httpx
from tests.conftest import register_and_create_student


async def test_assessment_generate_submit_guards_and_analytics(
    client: httpx.AsyncClient, curriculum_refs: dict
) -> None:
    headers, _ = await register_and_create_student(client, curriculum_refs)
    phy_id = str(curriculum_refs["physics"].id)
    newtons_id = str(curriculum_refs["topics"]["newtons-laws"].id)

    # Fresh student overview has zero fabricated metrics.
    empty_overview = (await client.get("/api/v1/progress/overview", headers=headers)).json()
    assert empty_overview["total_assessments_completed"] == 0
    assert empty_overview["overall_accuracy_percentage"] is None
    assert empty_overview["has_sufficient_data"] is False

    gen = await client.post(
        "/api/v1/assessments/generate",
        headers=headers,
        json={
            "subject_id": phy_id,
            "topic_id": newtons_id,
            "difficulty": "medium",
            "question_count": 3,
            "question_types": ["mcq", "numerical", "short_answer"],
        },
    )
    assert gen.status_code == 201, gen.text
    quiz = gen.json()
    assert len(quiz["questions"]) == 3
    # Answer keys MUST NOT be leaked before submission.
    assert "expected_answer" not in quiz["questions"][0]

    # /history route must NOT be shadowed by /{assessment_id}.
    history = await client.get("/api/v1/assessments/history", headers=headers)
    assert history.status_code == 200
    assert len(history.json()) == 1

    # Invalid question_id returns 400.
    bad_sub = await client.post(
        f"/api/v1/assessments/{quiz['id']}/submit",
        headers=headers,
        json={"answers": [{"question_id": str(uuid.uuid4()), "answer": "A"}]},
    )
    assert bad_sub.status_code == 400

    # Valid submission mixing right/wrong answers.
    answers = []
    for q in quiz["questions"]:
        if q["question_type"] == "mcq":
            answers.append({"question_id": q["id"], "answer": "B"})
        elif q["question_type"] == "numerical":
            answers.append({"question_id": q["id"], "answer": "999"})
        else:
            answers.append({"question_id": q["id"], "answer": "I am not sure."})

    sub = await client.post(
        f"/api/v1/assessments/{quiz['id']}/submit",
        headers=headers,
        json={"answers": answers},
    )
    assert sub.status_code == 200, sub.text
    submitted = sub.json()
    assert submitted["status"] == "submitted"
    assert "expected_answer" in submitted["questions"][0]
    assert submitted["result"]["total_questions"] == 3

    # Double submit blocked with 409 Conflict.
    dup = await client.post(
        f"/api/v1/assessments/{quiz['id']}/submit",
        headers=headers,
        json={"answers": answers},
    )
    assert dup.status_code == 409

    # Analytics & weaknesses reflect real stored scores.
    weak = (await client.get("/api/v1/progress/weaknesses", headers=headers)).json()
    assert any(t["topic_id"] == newtons_id for t in weak["weak_topics"])

    subj_prog = (await client.get("/api/v1/progress/subjects", headers=headers)).json()
    assert len(subj_prog) == 1
    assert subj_prog[0]["subject_code"] == "PHY-11"

    recs = (await client.get("/api/v1/recommendations", headers=headers)).json()
    assert len(recs) >= 1
    first_rec_id = recs[0]["id"]

    done = await client.post(f"/api/v1/recommendations/{first_rec_id}/complete", headers=headers)
    assert done.status_code == 200
    assert done.json()["status"] == "completed"
