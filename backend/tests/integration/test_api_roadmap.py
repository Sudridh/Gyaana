"""Integration tests for the NEB Final Exam Roadmap endpoints and student isolation."""

import httpx
from tests.conftest import register_and_create_student


async def test_roadmap_grades_progress_persistence_and_isolation(
    client: httpx.AsyncClient, curriculum_refs: dict
) -> None:
    headers_a, _ = await register_and_create_student(
        client, curriculum_refs, email="roadmap_a@gyaana.edu.np"
    )
    headers_b, _ = await register_and_create_student(
        client, curriculum_refs, email="roadmap_b@gyaana.edu.np"
    )

    # Default GET uses student's enrolled grade (Grade 11).
    g11 = await client.get("/api/v1/roadmap", headers=headers_a)
    assert g11.status_code == 200, g11.text
    g11_data = g11.json()
    assert g11_data["grade_number"] == 11
    assert g11_data["is_preview_grade"] is False
    assert g11_data["active_subject"]["subject_code"] == "PHY-11"

    # Previewing flagship Grade 12 Science Board Roadmap works cleanly.
    g12 = await client.get(
        "/api/v1/roadmap",
        headers=headers_a,
        params={"grade_number": 12, "subject_code": "PHY-12", "days_left": 14},
    )
    assert g12.status_code == 200, g12.text
    g12_data = g12.json()
    assert g12_data["grade_number"] == 12
    assert g12_data["is_preview_grade"] is True
    assert g12_data["days_left"] == 14
    assert len(g12_data["subjects"]) == 5
    assert g12_data["active_subject"]["theory_full_marks"] == 75.0
    assert g12_data["highest_roi_next"]["unit_slug"] == "electricity-magnetism"

    # Grade 12 CS accurately reflects 50-mark theory / 2-hour exam.
    cs12 = await client.get(
        "/api/v1/roadmap",
        headers=headers_a,
        params={"grade_number": 12, "subject_code": "CS-12"},
    )
    assert cs12.status_code == 200
    assert cs12.json()["active_subject"]["theory_full_marks"] == 50.0
    assert cs12.json()["active_subject"]["theory_pass_marks"] == 18.0

    # Grade 10 SEE works too.
    g10 = await client.get("/api/v1/roadmap", headers=headers_a, params={"grade_number": 10})
    assert g10.status_code == 200
    assert g10.json()["grade_number"] == 10

    # Marking Electricity & Magnetism (21/75 marks) as mastered updates weighted readiness cleanly.
    patch_resp = await client.patch(
        "/api/v1/roadmap/units/PHY-12/electricity-magnetism",
        headers=headers_a,
        json={"grade_number": 12, "status": "mastered", "confidence_level": 3},
    )
    assert patch_resp.status_code == 200, patch_resp.text
    patch_data = patch_resp.json()
    assert patch_data["unit"]["status"] == "mastered"
    assert patch_data["subject_estimated_marks"] == 21.0
    assert patch_data["subject_readiness_pct"] == 28.0

    # Student B's roadmap remains isolated at 0% readiness.
    g12_b = await client.get(
        "/api/v1/roadmap",
        headers=headers_b,
        params={"grade_number": 12, "subject_code": "PHY-12"},
    )
    assert g12_b.status_code == 200
    assert g12_b.json()["active_subject"]["readiness_pct"] == 0.0

    # On-demand AI 7-day game plan works in mock mode without external API calls.
    strat_resp = await client.post(
        "/api/v1/roadmap/ai-strategy",
        headers=headers_a,
        json={"grade_number": 12, "subject_code": "PHY-12", "days_left": 14, "language": "en"},
    )
    assert strat_resp.status_code == 200, strat_resp.text
    strat_data = strat_resp.json()
    assert strat_data["subject_code"] == "PHY-12"
    assert strat_data["provider_mode"] == "mock"
    assert len(strat_data["priority_units"]) == 3
    assert strat_data["strategy_markdown"]
