"""End-to-end 10-step hackathon demo runner against the real Gyaana FastAPI app."""

import argparse
import asyncio
import sys
import uuid
from pathlib import Path

import httpx

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.core.config import get_settings  # noqa: E402
from app.main import create_app  # noqa: E402


async def run_demo_workflow(client: httpx.AsyncClient) -> None:
    print("=" * 72)
    print("GYAANA — 10-STEP HACKATHON DEMONSTRATION")
    print("=" * 72)

    # Check health
    health = (await client.get("/api/v1/health")).json()
    print(
        f"[Health] status={health['status']} db={health['database_connected']} ai_provider={health['ai_provider']}"
    )

    # Step 1: Register and create a sample Grade 11 Science student
    email = f"demo_{uuid.uuid4().hex[:8]}@gyaana.edu.np"
    reg_resp = await client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "DemoPassword123!", "full_name": "Aarav Shrestha"},
    )
    assert reg_resp.status_code == 201, reg_resp.text
    token = reg_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    grades = (await client.get("/api/v1/curriculum/grades")).json()
    grade_11 = next(g for g in grades if g["grade_number"] == 11)

    # Step 2: Select Physics subject
    subjects = (
        await client.get(
            "/api/v1/curriculum/subjects",
            params={"grade_id": grade_11["id"], "stream": "science"},
        )
    ).json()
    physics = next(s for s in subjects if s["code"] == "PHY-11")
    math = next(s for s in subjects if s["code"] == "MATH-11")

    student_resp = await client.post(
        "/api/v1/students",
        headers=headers,
        json={
            "display_name": "Aarav Shrestha",
            "grade_id": grade_11["id"],
            "stream": "science",
            "subject_ids": [physics["id"], math["id"]],
            "preferred_language": "en",
            "learning_level": "intermediate",
            "academic_goals": ["Score A+ in NEB Grade 11 Physics", "Master Mechanics numericals"],
        },
    )
    assert student_resp.status_code == 201, student_resp.text
    student = student_resp.json()
    print(
        f"\n[1-2] Created student: {student['display_name']} | {student['grade_name']} ({student['stream']}) | Subjects: {[s['name'] for s in student['subjects']]}"
    )

    topics = (
        await client.get("/api/v1/curriculum/topics", params={"subject_id": physics["id"]})
    ).json()
    newtons_topic = next(t for t in topics if t["slug"] == "newtons-laws")

    # Step 3 & 4: Ask Gyaana about Newton's second law (Learn Mode & Solve Mode)
    learn_resp = await client.post(
        "/api/v1/tutor/chat",
        headers=headers,
        json={
            "message": "Can you explain Newton's second law of motion and F = ma with an example?",
            "mode": "learn",
            "language": "en",
            "subject_id": physics["id"],
            "topic_id": newtons_topic["id"],
        },
    )
    assert learn_resp.status_code == 200, learn_resp.text
    learn_data = learn_resp.json()
    print(
        f"\n[3-4] Tutor LEARN MODE (provider={learn_data['provider_mode']}, grounded={learn_data['curriculum_grounded']}):"
    )
    print(f"      Sources: {[s['document_title'] for s in learn_data['sources']]}")
    print(f"      Guiding Question: {learn_data['guiding_question']}")
    print(f"      Excerpt: {learn_data['answer'][:220]}...")

    # Step 5: Generate a short Physics quiz
    quiz_resp = await client.post(
        "/api/v1/assessments/generate",
        headers=headers,
        json={
            "subject_id": physics["id"],
            "topic_id": newtons_topic["id"],
            "difficulty": "medium",
            "question_count": 4,
            "question_types": ["mcq", "numerical"],
        },
    )
    assert quiz_resp.status_code == 201, quiz_resp.text
    quiz = quiz_resp.json()
    print(
        f"\n[5] Generated quiz '{quiz['title']}' with {len(quiz['questions'])} questions (grounded={quiz['curriculum_grounded']})."
    )

    # Step 6: Submit intentionally mixed/weak answers to demonstrate weakness detection
    submitted_answers = []
    for idx, q in enumerate(quiz["questions"]):
        if idx == 0 and q["question_type"] == "mcq":
            # Answer first MCQ correctly
            ans = q["options"][0]["label"]
        elif q["question_type"] == "mcq":
            # Intentionally wrong option
            ans = "D"
        else:
            # Intentionally wrong numerical value
            ans = "999 m/s^2"
        submitted_answers.append({"question_id": q["id"], "answer": ans, "time_taken_seconds": 35})

    # Step 7: Evaluate performance
    eval_resp = await client.post(
        f"/api/v1/assessments/{quiz['id']}/submit",
        headers=headers,
        json={"answers": submitted_answers},
    )
    assert eval_resp.status_code == 200, eval_resp.text
    evaluated = eval_resp.json()
    res = evaluated["result"]
    print(
        f"\n[6-7] Submitted & evaluated: {res['total_score']}/{res['max_score']} ({res['percentage']}%) | Correct: {res['correct_count']}/{res['total_questions']}"
    )

    # Step 8: Identify weak topic
    weak_resp = await client.get("/api/v1/progress/weaknesses", headers=headers)
    assert weak_resp.status_code == 200, weak_resp.text
    weaknesses = weak_resp.json()
    print(f"\n[8] Weakness detection: {weaknesses['note']}")
    for wt in weaknesses["weak_topics"]:
        print(
            f"    - WEAK: {wt['topic_title']} ({wt['accuracy_percentage']}% across {wt['attempts_count']} attempts)"
        )

    # Step 9: Generate & fetch personalized recommendations
    rec_resp = await client.get("/api/v1/recommendations", headers=headers)
    assert rec_resp.status_code == 200, rec_resp.text
    recs = rec_resp.json()
    print(f"\n[9] Personalized recommendations ({len(recs)} generated):")
    for rec in recs[:3]:
        print(
            f"    - [{rec['priority'].upper()}] {rec['recommendation_type']} -> {rec['topic_title']}: {rec['reason']}"
        )

    # Step 10: Retrieve updated student progress overview
    overview = (await client.get("/api/v1/progress/overview", headers=headers)).json()
    print(
        f"\n[10] Updated progress overview: completed={overview['total_assessments_completed']}, "
        f"questions={overview['total_questions_attempted']}, "
        f"overall_accuracy={overview['overall_accuracy_percentage']}%, "
        f"pending_recommendations={overview['recommendations_pending']}"
    )
    print("\n" + "=" * 72)
    print("DEMO COMPLETE — ALL 10 STEPS VERIFIED WITH REAL BACKEND STATE")
    print("=" * 72)


async def main() -> None:
    parser = argparse.ArgumentParser(description="Run Gyaana's 10-step hackathon demonstration.")
    parser.add_argument(
        "--base-url",
        default=None,
        help="Optional live server base URL (e.g. http://localhost:8000). Omit to run in-process ASGI.",
    )
    args = parser.parse_args()

    if args.base_url:
        async with httpx.AsyncClient(base_url=args.base_url, timeout=30.0) as client:
            await run_demo_workflow(client)
    else:
        settings = get_settings()
        app = create_app(settings)
        transport = httpx.ASGITransport(app=app)
        async with (
            app.router.lifespan_context(app),
            httpx.AsyncClient(
                transport=transport, base_url="http://gyaana.local", timeout=30.0
            ) as client,
        ):
            await run_demo_workflow(client)


if __name__ == "__main__":
    asyncio.run(main())
