"""Integration tests for health, auth, curriculum browsing, and student profile CRUD."""

import httpx
from tests.conftest import register_and_create_student


async def test_health_and_openapi_contract(client: httpx.AsyncClient) -> None:
    resp = await client.get("/api/v1/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["database_connected"] is True
    assert data["ai_provider"] == "mock"

    openapi = await client.get("/openapi.json")
    assert openapi.status_code == 200
    paths = openapi.json()["paths"]
    for expected in [
        "/api/v1/students",
        "/api/v1/students/me",
        "/api/v1/tutor/chat",
        "/api/v1/tutor/image",
        "/api/v1/assessments/generate",
        "/api/v1/assessments/history",
        "/api/v1/assessments/{assessment_id}/submit",
        "/api/v1/progress/overview",
        "/api/v1/progress/weaknesses",
        "/api/v1/recommendations",
        "/api/v1/curriculum/grades",
    ]:
        assert expected in paths, f"Missing endpoint {expected}"


async def test_curriculum_and_student_profile_lifecycle(
    client: httpx.AsyncClient, curriculum_refs: dict
) -> None:
    grades = (await client.get("/api/v1/curriculum/grades")).json()
    assert any(g["grade_number"] == 11 for g in grades)

    subjects = (
        await client.get(
            "/api/v1/curriculum/subjects",
            params={"grade_id": str(curriculum_refs["grade_11"].id), "stream": "science"},
        )
    ).json()
    assert any(s["code"] == "PHY-11" for s in subjects)

    chapters = (
        await client.get(
            "/api/v1/curriculum/chapters",
            params={"subject_id": str(curriculum_refs["physics"].id)},
        )
    ).json()
    assert len(chapters) >= 1

    topics = (
        await client.get(
            "/api/v1/curriculum/topics",
            params={"subject_id": str(curriculum_refs["physics"].id)},
        )
    ).json()
    assert any(t["slug"] == "newtons-laws" for t in topics)

    docs = (await client.get("/api/v1/curriculum/documents")).json()
    assert len(docs) == 2

    headers, profile = await register_and_create_student(client, curriculum_refs)
    assert profile["grade_number"] == 11
    assert profile["stream"] == "science"

    # Update learning preferences
    patch = await client.patch(
        "/api/v1/students/me",
        headers=headers,
        json={"preferred_language": "mixed", "learning_level": "beginner"},
    )
    assert patch.status_code == 200
    assert patch.json()["preferred_language"] == "mixed"
    assert patch.json()["learning_level"] == "beginner"

    # Duplicate student profile creation returns 409
    dup = await client.post(
        "/api/v1/students",
        headers=headers,
        json={
            "display_name": "Duplicate",
            "grade_id": str(curriculum_refs["grade_11"].id),
            "stream": "science",
        },
    )
    assert dup.status_code == 409


async def test_curriculum_pdf_upload_and_idempotency(
    client: httpx.AsyncClient, curriculum_refs: dict
) -> None:
    import pymupdf

    headers, _ = await register_and_create_student(client, curriculum_refs)
    phy_id = str(curriculum_refs["physics"].id)

    # Build a small real 2-page PDF in memory.
    doc = pymupdf.open()
    page1 = doc.new_page()
    page1.insert_text(
        (72, 72),
        "Rotational Dynamics Notes: Torque equals r cross F and moment of inertia I = sum(m * r^2).",
    )
    page2 = doc.new_page()
    page2.insert_text(
        (72, 72),
        "Conservation of angular momentum states that L = I * omega remains constant when net external torque is zero.",
    )
    pdf_bytes = doc.tobytes()
    doc.close()

    resp = await client.post(
        "/api/v1/curriculum/documents/upload",
        headers=headers,
        files={"file": ("rotational_notes.pdf", pdf_bytes, "application/pdf")},
        data={
            "title": "Rotational Dynamics Quick Notes",
            "subject_id": phy_id,
            "language": "en",
        },
    )
    assert resp.status_code == 201, resp.text
    payload = resp.json()
    assert payload["skipped_duplicate"] is False
    assert payload["chunks_created"] == 2
    assert payload["document"]["title"] == "Rotational Dynamics Quick Notes"

    # Re-uploading identical bytes skips duplicate cleanly.
    dup_resp = await client.post(
        "/api/v1/curriculum/documents/upload",
        headers=headers,
        files={"file": ("rotational_notes.pdf", pdf_bytes, "application/pdf")},
        data={"title": "Rotational Dynamics Quick Notes", "subject_id": phy_id},
    )
    assert dup_resp.status_code == 201
    assert dup_resp.json()["skipped_duplicate"] is True
    assert dup_resp.json()["chunks_created"] == 0

    doc_id = payload["document"]["id"]

    # Preview extracted chunks with real page numbers.
    chunks_resp = await client.get(f"/api/v1/curriculum/documents/{doc_id}/chunks")
    assert chunks_resp.status_code == 200, chunks_resp.text
    chunks_payload = chunks_resp.json()
    assert chunks_payload["document"]["id"] == doc_id
    assert len(chunks_payload["chunks"]) == 2
    assert chunks_payload["chunks"][0]["page_number"] == 1
    assert "Torque" in chunks_payload["chunks"][0]["content"]
    assert chunks_payload["chunks"][1]["page_number"] == 2
    assert "angular momentum" in chunks_payload["chunks"][1]["content"]

    # Built-in NEB curriculum study notes cannot be deleted.
    seed_resp = await client.post(
        "/api/v1/curriculum/documents/upload",
        headers=headers,
        files={"file": ("neb_seed.md", b"# NEB Physics Seed\nForce equals mass times acceleration.", "text/markdown")},
        data={
            "title": "NEB Seed Note",
            "subject_id": phy_id,
            "source_type": "open_study_note",
        },
    )
    assert seed_resp.status_code == 201, seed_resp.text
    seed_doc_id = seed_resp.json()["document"]["id"]
    forbid_resp = await client.delete(
        f"/api/v1/curriculum/documents/{seed_doc_id}",
        headers=headers,
    )
    assert forbid_resp.status_code == 403, forbid_resp.text

    # Deleting an uploaded note removes it and its chunks, allowing re-upload.
    del_resp = await client.delete(
        f"/api/v1/curriculum/documents/{doc_id}",
        headers=headers,
    )
    assert del_resp.status_code == 204, del_resp.text

    docs_after = (await client.get("/api/v1/curriculum/documents")).json()
    assert all(d["id"] != doc_id for d in docs_after)

    missing_chunks = await client.get(f"/api/v1/curriculum/documents/{doc_id}/chunks")
    assert missing_chunks.status_code == 404

    reupload_resp = await client.post(
        "/api/v1/curriculum/documents/upload",
        headers=headers,
        files={"file": ("rotational_notes.pdf", pdf_bytes, "application/pdf")},
        data={"title": "Rotational Dynamics Quick Notes", "subject_id": phy_id},
    )
    assert reupload_resp.status_code == 201, reupload_resp.text
    assert reupload_resp.json()["skipped_duplicate"] is False
    assert reupload_resp.json()["chunks_created"] == 2

    # Unsupported extension rejected cleanly with 400.
    bad_resp = await client.post(
        "/api/v1/curriculum/documents/upload",
        headers=headers,
        files={"file": ("malware.exe", b"MZ...", "application/octet-stream")},
    )
    assert bad_resp.status_code == 400


async def test_demo_with_progress_populates_real_analytics(
    client: httpx.AsyncClient,
) -> None:
    resp = await client.post("/api/v1/auth/demo-with-progress")
    assert resp.status_code == 201, resp.text
    headers = {"Authorization": f"Bearer {resp.json()['access_token']}"}

    overview = (await client.get("/api/v1/progress/overview", headers=headers)).json()
    assert overview["total_assessments_completed"] == 3
    assert overview["has_sufficient_data"] is True
    assert overview["recommendations_pending"] >= 2

    weaknesses = (await client.get("/api/v1/progress/weaknesses", headers=headers)).json()
    weak_titles = {t["topic_title"] for t in weaknesses["weak_topics"]}
    assert "Newton's Laws of Motion" in weak_titles
    assert "Work, Energy, and Power" in weak_titles
    assert "Integration" in weak_titles

    topics = (await client.get("/api/v1/progress/topics", headers=headers)).json()
    strong_titles = {t["topic_title"] for t in topics if t["mastery_status"] == "strong"}
    assert "Kinematics and Equations of Motion" in strong_titles
    assert "Algebra" in strong_titles
    assert "Differentiation" in strong_titles

    recs = (await client.get("/api/v1/recommendations", headers=headers)).json()
    assert any("si unit error" in r["reason"] for r in recs)


async def test_demo_with_progress_grade_12_populates_board_analytics_and_roadmap(
    client: httpx.AsyncClient,
) -> None:
    resp = await client.post("/api/v1/auth/demo-with-progress?grade=12")
    assert resp.status_code == 201, resp.text
    headers = {"Authorization": f"Bearer {resp.json()['access_token']}"}

    overview = (await client.get("/api/v1/progress/overview", headers=headers)).json()
    assert overview["total_assessments_completed"] == 3
    assert overview["has_sufficient_data"] is True
    assert overview["recommendations_pending"] >= 2

    weaknesses = (await client.get("/api/v1/progress/weaknesses", headers=headers)).json()
    weak_titles = {t["topic_title"] for t in weaknesses["weak_topics"]}
    assert "Alternating Currents & LCR Resonance" in weak_titles

    roadmap = (await client.get("/api/v1/roadmap", headers=headers)).json()
    assert roadmap["grade_number"] == 12
    assert roadmap["active_subject"]["subject_code"] == "PHY-12"
    assert roadmap["active_subject"]["readiness_pct"] > 25
    assert roadmap["highest_roi_next"]["unit_slug"] == "electricity-magnetism"
