# Gyaana — Backend & AI Intelligence Platform

**Gyaana** is an adaptive AI-powered educational backend for Nepali students aligned with Nepal's National Examination Board (NEB) curriculum structure.

> **Philosophy:** Do not merely give students answers. Help them understand how to arrive at those answers.

This repository contains **backend and AI intelligence only** (REST API, database migrations, RAG knowledge pipeline, tutoring orchestration, adaptive assessments, weakness detection, and personalized recommendations). Frontend applications live separately and integrate via [`API_INTEGRATION.md`](API_INTEGRATION.md).

---

## 1. Architecture Overview

Gyaana is built as a **modular monolith** with clear separation of concerns:

```
backend/
├── app/
│   ├── main.py                      # FastAPI factory, lifespan, CORS, rate limit, request ID
│   ├── api/v1/
│   │   ├── deps.py                  # Auth/student/DB/AI dependencies
│   │   ├── router.py                # Aggregated /api/v1 router
│   │   └── routes/                  # health, auth, students, curriculum, tutor, assessments, progress, recommendations
│   ├── core/                        # config, security (scrypt + JWT/Supabase), exceptions, logging, rate_limit
│   ├── domain/
│   │   ├── curriculum/              # Canonical enums (streams, languages, modes, difficulty)
│   │   ├── students/                # StudentLearningContext
│   │   ├── tutoring/                # Bounded conversation memory & Pillow image sanitizer
│   │   ├── assessments/             # Question key validator, deterministic MCQ/numerical evaluators, rubric clamp
│   │   └── analytics/               # Explainable weakness detector & recommendation engine
│   ├── services/                    # Auth, curriculum, student, tutoring, assessment, analytics, recommendation
│   ├── ai/
│   │   ├── interfaces/              # Vendor-neutral LLMProvider contract & typed DTOs
│   │   ├── providers/               # GeminiProvider (google-genai) + labelled MockLLMProvider
│   │   ├── prompts/                 # Learn/Solve tutor, multimodal OCR, assessment, rubric prompts
│   │   └── orchestration/           # Deterministic TutorOrchestrator (RAG + context + LLM)
│   ├── knowledge/                   # PyMuPDF/MD/TXT parser, overlapping chunker, embeddings, ingestion, retriever
│   ├── repositories/                # Async SQLAlchemy persistence repositories
│   ├── schemas/                     # Pydantic v2 request/response contracts
│   └── db/
│       ├── base.py, session.py      # Async SQLAlchemy engine & portable UUID/timestamp mixins
│       ├── models/                  # 19 normalized tables (18 educational + users)
│       ├── migrations/              # Alembic async migrations
│       └── supabase_rls.sql         # Ready-to-apply pgvector + Row Level Security SQL for Supabase
├── data/curriculum/                 # Original open demo study notes (NOT copyrighted NEB textbooks)
├── scripts/
│   ├── seed_database.py             # Idempotent NEB grades/subjects/chapters/topics/objectives seed
│   ├── ingest_curriculum.py         # CLI for ingesting demo notes or custom PDFs/MD/TXT
│   └── run_demo.py                  # Complete 10-step hackathon demonstration runner
└── tests/
    ├── unit/                        # Security, prompts, image validation, evaluators, analytics, RAG, AI resilience
    ├── integration/                 # API lifecycle, auth isolation, multimodal, 10-step demo, optional live Gemini
    └── evaluation/                  # Learn vs Solve pedagogy & multilingual quality checks
```

---

## 2. Technology Stack

- **Runtime & Package Manager:** Python 3.12+ with `uv`
- **API Framework:** FastAPI + Pydantic v2 + Uvicorn
- **ORM & Migrations:** SQLAlchemy 2.x (async) + Alembic
- **Database:** Supabase PostgreSQL (`asyncpg` + optional `pgvector` via `app/db/supabase_rls.sql`); zero-setup SQLite (`aiosqlite`) supported for local dev and tests
- **AI Provider:** Google Gemini API (`google-genai` SDK) behind `LLMProvider`, with an explicitly labelled `mock` provider (`AI_PROVIDER=mock`) for offline development/testing
- **Document & Image Processing:** PyMuPDF (`pymupdf`) for PDFs, Pillow for EXIF-stripped image validation/resizing
- **Auth:** `AUTH_MODE=hybrid|local|supabase` (local scrypt + HS256 JWT; Supabase HS256/JWKS JWT verification)
- **Testing & Quality:** `pytest`, `pytest-asyncio`, `httpx`, `ruff`

---

## 3. Quick Start (Local Development)

```bash
cd backend

# 1. Install dependencies (Python 3.12)
uv sync --python 3.12 --all-groups

# 2. Configure environment
cp .env.example .env

# 3. Apply database migrations
uv run alembic upgrade head

# 4. Seed NEB curriculum metadata (Grades 9-12, Physics, Chemistry, Math, etc.)
uv run python scripts/seed_database.py

# 5. Ingest original demo study notes into RAG
AI_PROVIDER=mock uv run python scripts/ingest_curriculum.py

# 6. Run the API server
AI_PROVIDER=mock uv run uvicorn app.main:app --reload
```

Interactive OpenAPI docs:
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`
- OpenAPI JSON: `http://localhost:8000/openapi.json`

---

## 4. Environment Configuration

Copy `.env.example` to `.env` and fill in the values you need:

| Variable | Description | Default |
|---|---|---|
| `DATABASE_URL` | `postgresql+asyncpg://...` (Supabase/Postgres) or `sqlite+aiosqlite:///./gyaana.db` | SQLite local DB |
| `AUTH_MODE` | `local`, `supabase`, or `hybrid` | `hybrid` |
| `JWT_SECRET_KEY` | Strong secret for local JWT signing | change in prod |
| `SUPABASE_URL` | Supabase project URL (for JWKS fallback) | empty |
| `SUPABASE_JWT_SECRET` | Supabase JWT secret (HS256 verification) | empty |
| `AI_PROVIDER` | `gemini` (requires `GEMINI_API_KEY`) or `mock` | `mock` |
| `GEMINI_API_KEY` | Google AI Studio / Gemini API key | empty |
| `GEMINI_TUTOR_MODEL` | Text tutoring & assessment model ID | `gemini-3.5-flash-lite` |
| `GEMINI_MULTIMODAL_MODEL` | Image question analysis model ID | `gemini-3.5-flash-lite` |
| `GEMINI_EMBEDDING_MODEL` | Embedding model ID | `gemini-embedding-001` |
| `AI_TIMEOUT_SECONDS` | Request timeout for Gemini calls | `30` |
| `AI_MAX_RETRIES` | Retry attempts on transient 429/5xx/timeouts | `2` |
| `RAG_MIN_SIMILARITY` | Minimum cosine similarity for citations | `0.18` |
| `MAX_IMAGE_UPLOAD_MB` | Max multimodal image upload size | `5` |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins | `http://localhost:3000,http://localhost:5173` |
| `RATE_LIMIT_ENABLED` | Enable per-IP sliding-window rate limiter | `true` |

> **Security:** Never expose `SUPABASE_SERVICE_ROLE_KEY` or `GEMINI_API_KEY` to any frontend application.

---

## 5. Supabase PostgreSQL & Local Postgres Setup

### Option A: Local Docker PostgreSQL (`pgvector/pgvector:pg16`)
```bash
docker compose up -d postgres
DATABASE_URL="postgresql+asyncpg://gyaana:gyaana_dev_password@localhost:5432/gyaana" uv run alembic upgrade head
```

### Option B: Supabase PostgreSQL
1. Set `DATABASE_URL=postgresql+asyncpg://postgres:<password>@db.<project-ref>.supabase.co:5432/postgres`.
2. Run `uv run alembic upgrade head`.
3. Execute `app/db/supabase_rls.sql` in the Supabase SQL Editor to enable `pgvector` and Row Level Security (`auth.uid()` owner-only isolation across all private student tables).
4. Set `AUTH_MODE=supabase` (or `hybrid`) and provide `SUPABASE_JWT_SECRET` or `SUPABASE_URL`.

---

## 6. Ingesting Curriculum PDFs & Study Notes

The demo dataset in `data/curriculum/` contains **original open study notes** written strictly for Gyaana hackathon testing (`source_type="open_study_note"`). They are **not** copyrighted NEB textbook extracts and carry no fake textbook page citations.

To ingest a real PDF textbook or permitted curriculum document:

```bash
uv run python scripts/ingest_curriculum.py \
  --file path/to/grade11_physics.pdf \
  --title "Grade 11 Physics Reference (Permitted Edition)" \
  --grade 11 \
  --subject-code PHY-11 \
  --stream science \
  --language en \
  --source-type permitted_pdf \
  --license-note "Used with permission"
```

Ingestion is idempotent by SHA-256 content hash and preserves real 1-based PDF page numbers.

---

## 7. Running the 10-Step Hackathon Demo

```bash
# In-process ASGI demo against local database (after migrate + seed + ingest):
AI_PROVIDER=mock uv run python scripts/run_demo.py

# Or against a running server:
uv run python scripts/run_demo.py --base-url http://localhost:8000
```

With a valid `GEMINI_API_KEY`, run with `AI_PROVIDER=gemini` to use live Google Gemini responses.

---

## 8. Running Tests & Linting

```bash
# Run full unit, integration, and evaluation test suite (mocked AI, no paid API required)
uv run pytest -v

# Optional: run live Gemini smoke test when credentials are available
RUN_LIVE_GEMINI_TESTS=1 GEMINI_API_KEY=your_key uv run pytest tests/integration/test_live_gemini_integration.py -v

# Lint and format check
uv run ruff check .
uv run ruff format --check .
```

---

## 9. API Endpoints Summary

All versioned endpoints live under `/api/v1` (plus `/health` alias). See [`API_INTEGRATION.md`](API_INTEGRATION.md) for complete request/response contracts.

- **Health:** `GET /api/v1/health`
- **Auth:** `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me`
- **Students:** `POST /api/v1/students`, `GET /api/v1/students/me`, `PATCH /api/v1/students/me`
- **Curriculum:** `GET /api/v1/curriculum/grades`, `/subjects`, `/chapters`, `/topics`, `/documents`
- **Tutoring:** `POST /api/v1/tutor/chat`, `POST /api/v1/tutor/image`, `GET /api/v1/tutor/conversations`, `GET /api/v1/tutor/conversations/{conversation_id}`
- **Assessments:** `POST /api/v1/assessments/generate`, `GET /api/v1/assessments/history`, `GET /api/v1/assessments/{assessment_id}`, `POST /api/v1/assessments/{assessment_id}/submit`
- **Progress & Analytics:** `GET /api/v1/progress/overview`, `/subjects`, `/topics`, `/weaknesses`
- **Recommendations:** `GET /api/v1/recommendations`, `POST /api/v1/recommendations/{recommendation_id}/complete`

---

## 10. Known Limitations

- **Single-node rate limiter:** Uses an in-memory sliding window suitable for hackathon demos; swap for a distributed store (e.g., API gateway/Redis) for multi-instance scaling.
- **Portable RAG vector storage:** Embeddings are persisted in `knowledge_chunks.embedding_json` with Python cosine scoring after strict SQL metadata filtering. On Supabase, `app/db/supabase_rls.sql` provisions a native `pgvector` column + HNSW index for larger corpora.
- **Demo knowledge coverage:** Only Grade 11 Physics (Mechanics) and Grade 11 Mathematics (Algebra & Calculus) original open demo notes are bundled. Additional subjects can be ingested with `scripts/ingest_curriculum.py` as permitted resources become available.
- **Mock mode transparency:** When `AI_PROVIDER=mock`, responses explicitly include `"provider_mode": "mock"` and `[MOCK MODE]` labels so mock outputs are never confused with live Gemini output. When `AI_PROVIDER=gemini` fails, the API returns HTTP `503` rather than silently falling back to mock.
- **Rule-based weakness detection:** Intentionally uses transparent, explainable rules (requiring ≥ 2 attempts per topic before classifying mastery/weakness and ≥ 2 repeated mistakes before reporting patterns) rather than opaque ML models.
