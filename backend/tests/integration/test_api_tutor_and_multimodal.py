"""Integration tests for tutoring chat, conversation memory, and multimodal image solving."""

import io

import httpx
from PIL import Image, ImageDraw
from tests.conftest import register_and_create_student


def _make_readable_image() -> bytes:
    img = Image.new("RGB", (320, 140), (255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.rectangle((10, 10, 310, 130), outline=(0, 0, 0), width=4)
    draw.text((25, 55), "F = ma, m = 5kg, F = 20N", fill=(0, 0, 0))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _make_blank_image() -> bytes:
    img = Image.new("RGB", (200, 200), (255, 255, 255))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


async def test_tutor_chat_learn_and_solve_with_memory(
    client: httpx.AsyncClient, curriculum_refs: dict
) -> None:
    headers, _ = await register_and_create_student(client, curriculum_refs)
    phy_id = str(curriculum_refs["physics"].id)
    topic_id = str(curriculum_refs["topics"]["newtons-laws"].id)

    learn_resp = await client.post(
        "/api/v1/tutor/chat",
        headers=headers,
        json={
            "message": "Explain Newton's second law of motion and F = ma",
            "mode": "learn",
            "language": "en",
            "subject_id": phy_id,
            "topic_id": topic_id,
        },
    )
    assert learn_resp.status_code == 200, learn_resp.text
    learn_data = learn_resp.json()
    assert learn_data["provider_mode"] == "mock"
    assert learn_data["curriculum_grounded"] is True
    assert len(learn_data["sources"]) >= 1
    assert learn_data["guiding_question"] is not None

    conv_id = learn_data["conversation_id"]
    solve_resp = await client.post(
        "/api/v1/tutor/chat",
        headers=headers,
        json={
            "message": "Now solve it completely using Newton's second law",
            "mode": "solve",
            "language": "en",
            "conversation_id": conv_id,
            "use_history": False,
        },
    )
    assert solve_resp.status_code == 200
    assert "Final Answer" in solve_resp.json()["answer"]

    detail = await client.get(f"/api/v1/tutor/conversations/{conv_id}", headers=headers)
    assert detail.status_code == 200
    assert len(detail.json()["messages"]) == 4


async def test_multimodal_image_readable_and_unreadable(
    client: httpx.AsyncClient, curriculum_refs: dict
) -> None:
    headers, _ = await register_and_create_student(client, curriculum_refs)
    phy_id = str(curriculum_refs["physics"].id)

    readable = await client.post(
        "/api/v1/tutor/image",
        headers=headers,
        files={"image": ("question.png", _make_readable_image(), "image/png")},
        data={"mode": "solve", "language": "en", "subject_id": phy_id},
    )
    assert readable.status_code == 200, readable.text
    data = readable.json()
    assert data["image_readable"] is True
    assert data["extracted_question"] is not None
    assert data["conversation_id"] is not None

    blank = await client.post(
        "/api/v1/tutor/image",
        headers=headers,
        files={"image": ("blank.png", _make_blank_image(), "image/png")},
        data={"mode": "learn", "language": "en", "subject_id": phy_id},
    )
    assert blank.status_code == 200, blank.text
    blank_data = blank.json()
    assert blank_data["image_readable"] is False
    assert blank_data["clarity_issue"] is not None
    assert blank_data["extracted_question"] is None

    # Unsupported file type returns 400
    bad = await client.post(
        "/api/v1/tutor/image",
        headers=headers,
        files={"image": ("notes.txt", b"not an image", "text/plain")},
    )
    assert bad.status_code == 400


async def test_multimodal_check_my_work_neb_step_marking(
    client: httpx.AsyncClient, curriculum_refs: dict
) -> None:
    headers, _ = await register_and_create_student(client, curriculum_refs)
    phy_id = str(curriculum_refs["physics"].id)

    resp = await client.post(
        "/api/v1/tutor/image",
        headers=headers,
        files={"image": ("rough_work.png", _make_readable_image(), "image/png")},
        data={
            "mode": "learn",
            "language": "en",
            "subject_id": phy_id,
            "task_type": "check_work",
            "max_marks": "4",
        },
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert data["image_readable"] is True
    assert data["task_type"] == "check_work"
    assert data["conversation_id"] is not None

    wc = data["work_check"]
    assert wc is not None
    assert wc["max_marks"] == 4.0
    assert 0.0 <= wc["score_awarded"] <= 4.0
    assert wc["first_error_line"]
    assert len(wc["step_marks"]) >= 3
    assert round(sum(s["awarded"] for s in wc["step_marks"]), 2) == wc["score_awarded"]
    assert round(sum(s["max_marks"] for s in wc["step_marks"]), 2) == wc["max_marks"]

    # Saved conversation persists the NEB step-marking card inside assistant image_metadata.
    conv_resp = await client.get(
        f"/api/v1/tutor/conversations/{data['conversation_id']}",
        headers=headers,
    )
    assert conv_resp.status_code == 200
    assistant_msgs = [m for m in conv_resp.json()["messages"] if m["role"] == "assistant"]
    assert assistant_msgs
    meta = assistant_msgs[-1]["image_metadata"]
    assert meta["task_type"] == "check_work"
    assert meta["work_check"]["score_awarded"] == wc["score_awarded"]

    # Blank image in check_work mode returns unreadable without awarding marks.
    blank = await client.post(
        "/api/v1/tutor/image",
        headers=headers,
        files={"image": ("blank_work.png", _make_blank_image(), "image/png")},
        data={"task_type": "check_work", "max_marks": "4"},
    )
    assert blank.status_code == 200
    assert blank.json()["image_readable"] is False
    assert blank.json()["work_check"] is None

    # Invalid task_type returns 400.
    invalid = await client.post(
        "/api/v1/tutor/image",
        headers=headers,
        files={"image": ("work.png", _make_readable_image(), "image/png")},
        data={"task_type": "magic_grade"},
    )
    assert invalid.status_code == 400


async def test_delete_single_and_all_conversations_with_isolation(
    client: httpx.AsyncClient, curriculum_refs: dict
) -> None:
    headers_a, _ = await register_and_create_student(
        client, curriculum_refs, email="student_a_del@gyaana.edu.np"
    )
    headers_b, _ = await register_and_create_student(
        client, curriculum_refs, email="student_b_del@gyaana.edu.np"
    )

    conv_a1 = (
        await client.post(
            "/api/v1/tutor/chat",
            headers=headers_a,
            json={"message": "What is inertia?", "mode": "learn", "language": "en"},
        )
    ).json()["conversation_id"]
    conv_a2 = (
        await client.post(
            "/api/v1/tutor/chat",
            headers=headers_a,
            json={"message": "What is torque?", "mode": "learn", "language": "en"},
        )
    ).json()["conversation_id"]
    conv_b1 = (
        await client.post(
            "/api/v1/tutor/chat",
            headers=headers_b,
            json={"message": "What is momentum?", "mode": "learn", "language": "en"},
        )
    ).json()["conversation_id"]

    # Student B cannot delete Student A's conversation.
    forbid = await client.delete(f"/api/v1/tutor/conversations/{conv_a1}", headers=headers_b)
    assert forbid.status_code == 403

    # Student A deletes one conversation.
    del_one = await client.delete(f"/api/v1/tutor/conversations/{conv_a1}", headers=headers_a)
    assert del_one.status_code == 204
    missing = await client.get(f"/api/v1/tutor/conversations/{conv_a1}", headers=headers_a)
    assert missing.status_code == 404

    list_a = (await client.get("/api/v1/tutor/conversations", headers=headers_a)).json()
    assert [c["id"] for c in list_a] == [conv_a2]

    # Student A clears all remaining conversations without affecting Student B.
    del_all = await client.delete("/api/v1/tutor/conversations", headers=headers_a)
    assert del_all.status_code == 200
    assert del_all.json()["deleted_count"] == 1
    assert (await client.get("/api/v1/tutor/conversations", headers=headers_a)).json() == []

    # Student B's conversation is still intact.
    still_b = await client.get(f"/api/v1/tutor/conversations/{conv_b1}", headers=headers_b)
    assert still_b.status_code == 200
