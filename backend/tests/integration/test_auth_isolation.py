"""Integration tests ensuring strict student data isolation across private endpoints."""

import httpx
from tests.conftest import register_and_create_student


async def test_student_cannot_access_another_students_records(
    client: httpx.AsyncClient, curriculum_refs: dict
) -> None:
    headers_a, _ = await register_and_create_student(
        client, curriculum_refs, display_name="Student A"
    )
    headers_b, _ = await register_and_create_student(
        client, curriculum_refs, display_name="Student B"
    )
    phy_id = str(curriculum_refs["physics"].id)
    newtons_id = str(curriculum_refs["topics"]["newtons-laws"].id)

    # Unauthenticated request rejected
    assert (await client.get("/api/v1/students/me")).status_code == 401

    # Student A creates conversation & assessment & recommendation
    chat_a = (
        await client.post(
            "/api/v1/tutor/chat",
            headers=headers_a,
            json={"message": "Explain Newton's second law", "mode": "learn", "subject_id": phy_id},
        )
    ).json()
    conv_id = chat_a["conversation_id"]

    quiz_a = (
        await client.post(
            "/api/v1/assessments/generate",
            headers=headers_a,
            json={"subject_id": phy_id, "topic_id": newtons_id, "question_count": 2},
        )
    ).json()
    quiz_id = quiz_a["id"]

    await client.post(
        f"/api/v1/assessments/{quiz_id}/submit",
        headers=headers_a,
        json={
            "answers": [{"question_id": q["id"], "answer": "wrong"} for q in quiz_a["questions"]]
        },
    )
    recs_a = (await client.get("/api/v1/recommendations", headers=headers_a)).json()
    rec_id = recs_a[0]["id"]

    # Student B MUST receive 403 on all of Student A's resources
    assert (
        await client.get(f"/api/v1/tutor/conversations/{conv_id}", headers=headers_b)
    ).status_code == 403
    assert (
        await client.get(f"/api/v1/assessments/{quiz_id}", headers=headers_b)
    ).status_code == 403
    assert (
        await client.post(
            f"/api/v1/assessments/{quiz_id}/submit",
            headers=headers_b,
            json={"answers": [{"question_id": quiz_a["questions"][0]["id"], "answer": "A"}]},
        )
    ).status_code == 403
    assert (
        await client.post(f"/api/v1/recommendations/{rec_id}/complete", headers=headers_b)
    ).status_code == 403
