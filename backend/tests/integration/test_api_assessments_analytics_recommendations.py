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


async def test_neb_exam_blueprints_and_old_is_gold_simulation(
    client: httpx.AsyncClient, curriculum_refs: dict
) -> None:
    # Blueprints discovery endpoint must NOT be shadowed by /{assessment_id}.
    bp_resp = await client.get("/api/v1/assessments/blueprints")
    assert bp_resp.status_code == 200, bp_resp.text
    blueprints = bp_resp.json()
    assert len(blueprints) == 3
    modes = {b["mode"] for b in blueprints}
    assert {"old_is_gold_sprint", "neb_mini_board", "see_model_set"} == modes

    headers, _ = await register_and_create_student(client, curriculum_refs)
    phy_id = str(curriculum_refs["physics"].id)

    # Generate Old is Gold High-Yield Drill (20 marks, 20 min, 5 Qs across Groups A/B/C).
    gen = await client.post(
        "/api/v1/assessments/generate",
        headers=headers,
        json={
            "subject_id": phy_id,
            "difficulty": "medium",
            "exam_mode": "old_is_gold_sprint",
            "pyq_pattern_focus": "derivations_and_laws",
        },
    )
    assert gen.status_code == 201, gen.text
    exam = gen.json()
    assert exam["exam_mode"] == "old_is_gold_sprint"
    assert exam["time_limit_minutes"] == 20
    assert len(exam["questions"]) == 5
    assert sum(q["max_points"] for q in exam["questions"]) == 20.0
    assert {q["section_group"] for q in exam["questions"]} == {"Group A", "Group B", "Group C"}

    answers = []
    for q in exam["questions"]:
        if q["question_type"] == "mcq":
            answers.append({"question_id": q["id"], "answer": "A"})
        else:
            answers.append(
                {
                    "question_id": q["id"],
                    "answer": (
                        "Newton's law relates momentum rate change to net force. "
                        "Action and reaction act on different bodies, so F_net = ma, "
                        "giving 20 N, 4 m/s^2, and SI units clearly derived."
                    ),
                }
            )

    sub = await client.post(
        f"/api/v1/assessments/{exam['id']}/submit",
        headers=headers,
        json={"answers": answers},
    )
    assert sub.status_code == 200, sub.text
    graded = sub.json()
    assert graded["result"]["neb_grade"] in {"A+", "A", "B+", "B", "C+", "C", "D", "NG"}
    assert graded["result"]["neb_gpa"] is not None
    sec_names = [s["name"] for s in graded["result"]["section_breakdown"]]
    assert sec_names == ["Group A", "Group B", "Group C"]
    assert any(q["marking_rubric"] for q in graded["questions"])


async def test_chemistry_and_see_science_curriculum_seeded(
    client: httpx.AsyncClient, curriculum_refs: dict
) -> None:
    topics = curriculum_refs["topics"]
    assert "stoichiometry-mole-concept" in topics
    assert "chemical-bonding" in topics
    assert "see-pressure-archimedes" in topics
    assert "see-electricity-magnetism" in topics

    # Confirm Grade 10 SEE Science subjects & topics are retrievable over API.
    grades = (await client.get("/api/v1/curriculum/grades")).json()
    g10 = next(g for g in grades if g["grade_number"] == 10)
    subjs = (await client.get(f"/api/v1/curriculum/subjects?grade_id={g10['id']}")).json()
    sci10 = next(s for s in subjs if s["code"] == "SCI-10")
    api_topics = (await client.get(f"/api/v1/curriculum/topics?subject_id={sci10['id']}")).json()
    assert len(api_topics) == 4

