# Gyaana API Integration Contract (Frontend Handoff)

This document describes the complete REST API contract for integrating any independent frontend with the Gyaana backend. No knowledge of backend internals is required.

- **Base URL (local dev):** `http://localhost:8000`
- **API Prefix:** `/api/v1`
- **Interactive OpenAPI Docs:** `GET /docs`, `GET /redoc`, `GET /openapi.json`
- **Content-Type:** `application/json` (except `POST /api/v1/tutor/image`, which uses `multipart/form-data`)
- **Correlation Header:** Every response includes `X-Request-ID`.

---

## 1. Authentication

Protected endpoints require an HTTP Bearer token:

```http
Authorization: Bearer <access_token>
```

The backend supports three `AUTH_MODE` configurations:
1. **`local` / `hybrid` (default for dev & MVP):** Frontend calls `POST /api/v1/auth/register` or `POST /api/v1/auth/login` to obtain `access_token`.
2. **`supabase` / `hybrid`:** Frontend signs in directly with Supabase Auth and passes the Supabase `session.access_token` as the Bearer token.

**Student Onboarding Flow:**
1. Authenticate (local or Supabase).
2. Call `GET /api/v1/students/me`. If it returns `404`, collect grade/stream/subjects/language and call `POST /api/v1/students`.
3. Once created, all tutoring, assessment, progress, and recommendation endpoints work automatically scoped to that student.

---

## 2. Standard Error Format

All error responses (`4xx` and `5xx`) use a uniform JSON envelope:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable error description.",
    "details": null,
    "request_id": "a1b2c3d4e5f60718"
  }
}
```

Common HTTP status codes:
- `400` — Invalid business input (e.g., unsupported image format, unknown question ID).
- `401` — Missing, invalid, or expired Bearer token.
- `403` — Authenticated user attempted to access another student's resource.
- `404` — Resource not found (including uncreated student profile).
- `409` — Conflict (duplicate email, duplicate student profile, double-submitted assessment).
- `413` — Uploaded image exceeds `MAX_IMAGE_UPLOAD_MB`.
- `422` — Request JSON/query failed Pydantic schema validation.
- `429` — Rate limit exceeded (`Retry-After: 60` header included).
- `502` / `503` — AI provider returned malformed output or is temporarily unavailable.

---

## 3. Canonical Enum Values

| Field | Allowed Values |
|---|---|
| `stream` | `"general"`, `"science"`, `"management"`, `"humanities"`, `"education"`, `"law"` |
| `preferred_language` / `language` | `"en"` (English), `"ne"` (Nepali Devanagari), `"ne_roman"` (Romanized Nepali), `"mixed"` (Nepali-English) |
| `learning_level` | `"beginner"`, `"intermediate"`, `"advanced"` |
| `mode` (tutor) | `"learn"` (Socratic guiding hints), `"solve"` (complete step-by-step derivation) |
| `difficulty` | `"easy"`, `"medium"`, `"hard"` |
| `question_type` | `"mcq"`, `"short_answer"`, `"numerical"`, `"conceptual"`, `"exam_oriented"` |
| `mastery_status` | `"insufficient_data"`, `"weak"`, `"developing"`, `"proficient"`, `"strong"` |
| `priority` | `"high"`, `"medium"`, `"low"` |
| `provider_mode` | `"gemini"` (live Google Gemini), `"mock"` (offline development mock) |

---

## 4. Endpoints

### Health

#### `GET /api/v1/health` (public, also aliased at `GET /health`)
```json
{
  "status": "ok",
  "app_name": "Gyaana Backend",
  "version": "0.1.0",
  "environment": "development",
  "database_connected": true,
  "ai_provider": "mock",
  "auth_mode": "hybrid"
}
```

---

### Authentication

#### `POST /api/v1/auth/register` (public, disabled when `AUTH_MODE=supabase`)
Request:
```json
{
  "email": "aarav@gyaana.edu.np",
  "password": "StrongPassword123!",
  "full_name": "Aarav Shrestha"
}
```
Response (`201 Created`):
```json
{
  "access_token": "<jwt>",
  "token_type": "bearer",
  "expires_in": 86400,
  "user": {
    "user_id": "2c5f...",
    "email": "aarav@gyaana.edu.np",
    "full_name": "Aarav Shrestha",
    "auth_provider": "local",
    "role": "student"
  }
}
```

#### `POST /api/v1/auth/login` (public)
Request: `{ "email": "...", "password": "..." }`
Response (`200 OK`): Same `TokenResponse` as `/register`.

#### `POST /api/v1/auth/demo-with-progress` (dev/demo only)
Creates a Grade 11 Science demo student populated with 3 real DB-graded quizzes and analytics-computed weaknesses/recommendations. Disabled when `APP_ENV=production` or `AUTH_MODE=supabase`. Returns `201 Created` with `TokenResponse`.

#### `GET /api/v1/auth/me` (auth required)
Response (`200 OK`): `user` object above.

---

### Curriculum (public)

#### `GET /api/v1/curriculum/grades`
Returns array of grades:
```json
[
  {
    "id": "uuid",
    "code": "grade-11",
    "name": "Grade 11",
    "grade_number": 11,
    "description": "NEB Higher Secondary Grade 11 across major academic streams.",
    "available_streams": ["science", "management", "humanities", "education", "law"],
    "is_active": true
  }
]
```

#### `GET /api/v1/curriculum/subjects?grade_id=<uuid>&stream=science`
Returns array of subjects (`id`, `grade_id`, `code`, `name`, `stream`, `description`, `is_compulsory`).

#### `GET /api/v1/curriculum/chapters?subject_id=<uuid>`
Returns array of chapters (`id`, `subject_id`, `chapter_number`, `title`, `description`).

#### `GET /api/v1/curriculum/topics?chapter_id=<uuid>&subject_id=<uuid>`
Returns array of topics with `prerequisite_topic_ids` and nested `learning_objectives`.

#### `GET /api/v1/curriculum/documents?grade_id=<uuid>&subject_id=<uuid>`
Returns ingested RAG documents (`title`, `source_filename`, `source_type`, `license_note`, `total_chunks`, `language`).

#### `POST /api/v1/curriculum/documents/upload` (auth + student profile required, `multipart/form-data`)
Parses a `.pdf` (preserving 1-based page numbers via PyMuPDF), `.md`, or `.txt` file, chunks it, generates embeddings, and persists it idempotently by SHA-256 hash.
Form fields: `file` (required), `title`, `subject_id`, `grade_id`, `stream`, `language` (`en`/`ne`/`ne_roman`/`mixed`), `source_type`, `license_note`.
Response (`201 Created`): `{ "document": { ... }, "chunks_created": 4, "skipped_duplicate": false, "embedding_model": "...", "provider_mode": "gemini" }`.

---

### Students (auth required)

#### `POST /api/v1/students`
Request:
```json
{
  "display_name": "Aarav Shrestha",
  "grade_id": "<uuid>",
  "stream": "science",
  "subject_ids": ["<physics_uuid>", "<math_uuid>"],
  "preferred_language": "en",
  "learning_level": "intermediate",
  "academic_goals": ["Score A+ in NEB Grade 11 Physics"]
}
```
Response (`201 Created`):
```json
{
  "id": "<student_uuid>",
  "auth_user_id": "<user_uuid>",
  "display_name": "Aarav Shrestha",
  "grade_id": "<grade_uuid>",
  "grade_number": 11,
  "grade_name": "Grade 11",
  "stream": "science",
  "preferred_language": "en",
  "learning_level": "intermediate",
  "academic_goals": ["Score A+ in NEB Grade 11 Physics"],
  "subjects": [
    { "id": "<physics_uuid>", "code": "PHY-11", "name": "Physics", "stream": "science", "is_compulsory": false }
  ],
  "created_at": "2026-12-19T06:00:00Z",
  "updated_at": "2026-12-19T06:00:00Z"
}
```

#### `GET /api/v1/students/me`
Returns the current student profile (`404` if not created yet).

#### `PATCH /api/v1/students/me`
Accepts any subset of `display_name`, `grade_id`, `stream`, `subject_ids`, `preferred_language`, `learning_level`, `academic_goals`. Returns updated `StudentResponse`.

---

### AI Tutoring & Multimodal Solver (auth + student profile required)

#### `POST /api/v1/tutor/chat`
Request:
```json
{
  "message": "Explain Newton's second law of motion with an example.",
  "mode": "learn",
  "language": "en",
  "subject_id": "<uuid or null>",
  "topic_id": "<uuid or null>",
  "conversation_id": "<uuid or null>"
}
```
Response (`200 OK`):
```json
{
  "conversation_id": "<uuid>",
  "message_id": "<uuid>",
  "mode": "learn",
  "language": "en",
  "answer": "...",
  "detected_concepts": ["Newton's Laws of Motion", "Force and Acceleration (F = ma)"],
  "guiding_question": "If you push a lighter scooter and a heavier microbus with the exact same force, which one accelerates faster — and why?",
  "hints": ["Think about momentum p = m*v..."],
  "possible_misunderstanding": null,
  "common_mistakes": ["Forgetting to subtract opposing friction before applying F = ma."],
  "curriculum_grounded": true,
  "grounding_note": "Grounded in 2 retrieved reference chunk(s) matching Grade 11 Physics.",
  "sources": [
    {
      "chunk_id": "<uuid>",
      "document_title": "Grade 11 Physics — Mechanics Open Study Notes (Demo)",
      "source_filename": "grade11_physics_mechanics.md",
      "source_type": "open_study_note",
      "section_title": "Newton's Laws of Motion",
      "page_number": null,
      "language": "en",
      "similarity": 0.48
    }
  ],
  "provider_mode": "mock",
  "model_name": "mock-tutor-v1"
}
```

> **UI Tip:** Render `provider_mode === "mock"` as a subtle dev badge if needed, and display `sources` only when `curriculum_grounded === true`.

#### `POST /api/v1/tutor/image` (`multipart/form-data`)
Form fields:
- `image` (**required**, file): `image/jpeg`, `image/png`, or `image/webp`. Max size controlled by `MAX_IMAGE_UPLOAD_MB` (default 5 MB). Raw image bytes are processed in memory, EXIF-stripped, and NOT stored on disk.
- `note` (optional, string, max 1000 chars): extra student question/context.
- `mode` (optional, default `"learn"`): `"learn"` or `"solve"`.
- `language` (optional): `"en"`, `"ne"`, `"ne_roman"`, `"mixed"`.
- `subject_id`, `topic_id`, `conversation_id` (optional UUID strings).

Response (`200 OK`):
- When readable: `image_readable: true`, `extracted_question` populated, full tutoring explanation, citations, and `conversation_id`.
- When unreadable/blurry/blank: `image_readable: false`, `clarity_issue` explains why, `extracted_question: null`, and `answer` politely asks for a clearer image (no hallucinated solution).

#### `GET /api/v1/tutor/conversations?limit=20&offset=0`
Returns array of conversation summaries (`id`, `subject_id`, `topic_id`, `title`, `mode`, `language`, `created_at`, `updated_at`).

#### `GET /api/v1/tutor/conversations/{conversation_id}`
Returns conversation summary plus ordered `messages` array (`role`, `content`, `mode`, `language`, `curriculum_grounded`, `citations_json`, `has_image`, `image_metadata`, `created_at`). Returns `403` if owned by another student.

---

### Assessments (auth + student profile required)

#### `POST /api/v1/assessments/generate`
Request:
```json
{
  "subject_id": "<physics_uuid>",
  "chapter_id": null,
  "topic_id": "<newtons_laws_uuid>",
  "difficulty": "medium",
  "question_count": 4,
  "question_types": ["mcq", "numerical"],
  "language": "en",
  "title": null
}
```
Response (`201 Created`): Returns `AssessmentResponse` with `status: "generated"`, `result: null`, and `questions` **without** `expected_answer` or `explanation`.

#### `GET /api/v1/assessments/history?subject_id=<uuid>&limit=20&offset=0`
Returns array of assessment summaries (`id`, `title`, `difficulty`, `status`, `question_count`, `percentage`, `total_score`, `max_score`, `created_at`, `submitted_at`).

#### `GET /api/v1/assessments/{assessment_id}`
- Before submission: hides `expected_answer` and `explanation`.
- After submission: includes `expected_answer`, `explanation`, `submitted_answer`, `is_correct`, `score_awarded`, `evaluation_method`, `feedback`, and full `result`.

#### `POST /api/v1/assessments/{assessment_id}/submit`
Request:
```json
{
  "answers": [
    { "question_id": "<q1_uuid>", "answer": "A", "time_taken_seconds": 25 },
    { "question_id": "<q2_uuid>", "answer": "3 m/s^2", "time_taken_seconds": 45 }
  ]
}
```
Response (`200 OK`): Full reviewed `AssessmentResponse` including `result`:
- `total_score`, `max_score`, `percentage`, `correct_count`, `total_questions`
- `topic_breakdown`: array of `{ name, attempts, correct, score, max_score, accuracy_percentage }`
- `difficulty_breakdown`: array of `{ name, attempts, correct, score, max_score, accuracy_percentage }`
- `summary_feedback`

Submitting an already-submitted assessment returns `409 Conflict`.

---

### Progress & Weakness Analytics (auth + student profile required)

All analytics are strictly computed from persisted database records (no fabricated metrics).

#### `GET /api/v1/progress/overview`
```json
{
  "total_assessments_completed": 1,
  "total_questions_attempted": 4,
  "overall_accuracy_percentage": 16.67,
  "has_sufficient_data": true,
  "weak_topics": [],
  "strong_topics": [],
  "recent_assessments": [
    { "assessment_id": "<uuid>", "title": "...", "percentage": 16.67, "submitted_at": "..." }
  ],
  "recommendations_pending": 2
}
```

#### `GET /api/v1/progress/subjects`
Returns subject-wise accuracy, assessments completed, questions attempted, score, max score.

#### `GET /api/v1/progress/topics?subject_id=<uuid>`
Returns per-topic `accuracy_percentage`, `mastery_status`, `trend`, `difficulty_stats`, `mistake_patterns`, `last_assessed_at`.

#### `GET /api/v1/progress/weaknesses?subject_id=<uuid>`
Separates topics into:
- `weak_topics` (`< 60%` accuracy with ≥ 2 attempts)
- `developing_topics` (`60–74.9%` with ≥ 2 attempts)
- `insufficient_data_topics` (`< 2` attempts — never falsely labelled weak)
- `note` (human-readable explanation)

---

### Personalized Recommendations (auth + student profile required)

#### `GET /api/v1/recommendations?status=pending`
Optional `status`: `"pending"` or `"completed"`.
```json
[
  {
    "id": "<uuid>",
    "subject_id": "<uuid>",
    "subject_name": "Physics",
    "topic_id": "<uuid>",
    "topic_title": "Kinematics and Equations of Motion",
    "learning_objective_id": "<uuid>",
    "recommendation_type": "review_prerequisite",
    "priority": "high",
    "priority_score": 95,
    "reason": "Your accuracy on 'Newton's Laws of Motion' is 16.7% across 4 attempt(s), and its prerequisite 'Kinematics and Equations of Motion' has not been demonstrated yet.",
    "suggested_activity": "Revise 'Kinematics and Equations of Motion' in Learn Mode before re-attempting easy practice problems on 'Newton's Laws of Motion'.",
    "target_difficulty": "easy",
    "status": "pending",
    "created_at": "...",
    "completed_at": null
  }
]
```

#### `POST /api/v1/recommendations/{recommendation_id}/complete`
Marks a recommendation `"completed"` and returns the updated object (`403` if owned by another student).
