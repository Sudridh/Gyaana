# Gyaana

AI-powered personalized educational intelligence platform for Nepali students, aligned with Nepal's National Examination Board (NEB) curriculum.

## Repository Layout

- `backend/` — FastAPI modular monolith backend, AI tutoring engine, RAG knowledge system, adaptive assessments, analytics, and database migrations.
- `frontend/` — React + Vite + TypeScript + Tailwind UI built from the **Gyaana — Academic Clarity** Google Stitch export and wired directly to `/api/v1/*`.
- `docker-compose.yml` — Optional local PostgreSQL + `pgvector` database for development.

## Quick Start (Two Terminals)

### Terminal 1 — Backend API (`http://localhost:8000`)

```bash
cd backend
uv sync --python 3.12 --all-groups
cp .env.example .env
uv run alembic upgrade head
uv run python scripts/seed_database.py
AI_PROVIDER=mock uv run python scripts/ingest_curriculum.py
AI_PROVIDER=mock uv run uvicorn app.main:app --reload
```

### Terminal 2 — Frontend UI (`http://localhost:5173`)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` and click **"Launch Grade 11 Science Demo"** (or register your own student account) to explore:
- **Dashboard** — real progress overview, focus areas, active recommendations, and recent activity.
- **AI Tutor** — Learn Mode (Socratic hints) & Solve Mode (step-by-step derivations), EN/नेपाली/Roman/Mixed support, RAG grounding citations, and multimodal question image upload.
- **Practice & Quizzes** — adaptive quiz configurator, MCQ/numerical/descriptive runner, timer, and deterministic + rubric grading.
- **Quiz Results** — question-by-question review, topic/difficulty breakdown, and prerequisite-aware revision steps.

See [`backend/README.md`](backend/README.md) and [`backend/API_INTEGRATION.md`](backend/API_INTEGRATION.md) for backend details and full API contracts.
