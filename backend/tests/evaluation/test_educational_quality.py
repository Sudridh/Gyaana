"""Evaluation tests validating pedagogy, multilingual behavior, and citation honesty."""

import httpx
from tests.conftest import register_and_create_student


async def test_learn_vs_solve_pedagogy_and_languages(
    client: httpx.AsyncClient, curriculum_refs: dict
) -> None:
    headers, _ = await register_and_create_student(client, curriculum_refs)
    phy_id = str(curriculum_refs["physics"].id)

    learn_en = (
        await client.post(
            "/api/v1/tutor/chat",
            headers=headers,
            json={
                "message": "Explain Newton's second law",
                "mode": "learn",
                "language": "en",
                "subject_id": phy_id,
            },
        )
    ).json()
    assert learn_en["guiding_question"] is not None
    assert len(learn_en["hints"]) >= 1

    solve_en = (
        await client.post(
            "/api/v1/tutor/chat",
            headers=headers,
            json={
                "message": "Explain Newton's second law",
                "mode": "solve",
                "language": "en",
                "subject_id": phy_id,
            },
        )
    ).json()
    assert "Verification" in solve_en["answer"]
    assert "Common Mistakes" in solve_en["answer"]

    learn_ne = (
        await client.post(
            "/api/v1/tutor/chat",
            headers=headers,
            json={
                "message": "Explain Newton's second law",
                "mode": "learn",
                "language": "ne",
                "subject_id": phy_id,
            },
        )
    ).json()
    # Devanagari characters present in Nepali response
    assert any("\u0900" <= ch <= "\u097f" for ch in learn_ne["answer"])

    learn_roman = (
        await client.post(
            "/api/v1/tutor/chat",
            headers=headers,
            json={
                "message": "Explain Newton's second law",
                "mode": "learn",
                "language": "ne_roman",
                "subject_id": phy_id,
            },
        )
    ).json()
    assert learn_roman["language"] == "ne_roman"
    assert "Namaste" in learn_roman["answer"]
