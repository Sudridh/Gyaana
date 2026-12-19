# Gyaana — NEB-Native AI Learning & Exam Intelligence Platform

**Gyaana** is an adaptive, curriculum-aligned educational intelligence platform built for Nepali students preparing for **SEE (Grade 10)** and **NEB Grade 11–12 Board Examinations**.

Instead of dumping generic text answers like a chatbot, Gyaana closes the full learning loop:

> **Plan** (NEB 75-mark Roadmap) → **Visualize** (6 Live STEM Labs) → **Master** (AI Tutor + Handwritten Step-Marking) → **Prove** (Old is Gold Exam Simulator & Prerequisite Mastery Map)

---

## Flagship Features

### 1. 6-Simulation Interactive Visual Concept Lab Studio (`/lab`)
Custom 60fps high-DPI HTML5 `<canvas>` and interactive pointer-draggable `<svg>` engines — zero LLM latency, light/dark mode native, with **Challenge Missions** (`localStorage` tracked) and 1-click **Ask AI Tutor** parameter transfer:
- **Projectile Motion & Gravity Arena** (`?sim=projectile`) — live velocity vectors, ghost comparison arcs, Earth/Moon/Mars gravity, draggable target flag.
- **Series LCR AC Resonance & Dual Oscilloscope** (`?sim=lcr`) — live `V(t)`/`I(t)` waveforms, rotating phasor diagram, resonance `I(f)` curve, emerald `RESONANCE LOCKED` state (`PHY-12`, 21/75m unit).
- **Young's Double Slit Wave Interference** (`?sim=optics`) — 2D coherent wave superposition, true visible-light RGB (`400–700 nm`), live intensity graph & fringe-width `β` caliper (`PHY-12`, 15/75m unit).
- **Calculus Derivative, Integral & Riemann Studio** (`?sim=calculus`) — draggable bounds `a, b` and tangent `x₀`, signed teal/rose area, toggleable Riemann rectangles (`N = 4–40`), dashed `f'(x)` overlay (`MATH-11/12`, 20/75m unit).
- **Tiltable Inclined Plane & Newton's 2nd Law** (`?sim=inclined`) — live FBD vectors, static vs kinetic hold, critical angle `θc = tan⁻¹(μ)`, live `v(t)` sparkline.
- **Ideal Gas Law (`PV = nRT`) Molecular Piston** (`?sim=gas`) — 2D particle collisions colored by temperature (`150–600 K`), animated piston lid, live `P–V` isotherm.

### 2. NEB Final Exam Roadmap (`/roadmap`)
- Official **CDC/NEB specification blueprints** for **Grade 12 Science** (`PHY-12`, `CHE-12`, `MATH-12`, `BIO-12` at **75 Theory / 25 Practical**, `CS-12` at **50 Theory / 50 Practical / 2h**), plus Grade 11 Science and Grade 10 SEE.
- Persisted per-unit progress (`not_started` → `in_progress` → `revised` → `mastered`) fused with live quiz `TopicPerformance`.
- Deterministic **marks-weighted readiness score**, **27/75 pass-safety gauge**, **Highest-ROI Next Unit** recommender, adaptive `14d` / `30d` / `60d` study phases, on-demand bilingual **7-day AI Game Plan**, and 1-click deep-links into matching Visual Labs, Quizzes, and AI Tutor prompts.

### 3. Multimodal AI Tutor & "Check My Work" Handwritten Step-Marking (`/tutor`)
- **Learn Mode (Socratic hints)** vs **Solve Mode (structured textbook derivations)** with KaTeX math rendering.
- **Check My Work**: upload a photo of handwritten rough work to receive deterministic **NEB partial step-marking** pinpointing the exact line of error.
- **English, नेपाली (Devanagari), Romanized Nepali, and Mixed** text + voice support.
- **Study Library (PDF RAG)**: upload course PDFs (`PyMuPDF` chunking + retrieval) with visible grounding citations and full chunk inspection/deletion.
- Verified visual diagram cards with strict title-relevance filtering.

### 4. NEB / *Old is Gold* Exam Simulator & Prerequisite Mastery Map (`/quizzes`, `/dashboard`)
- Timed Group A / B / C exam simulations matching NEB paper structures with official **NEB GPA (`A+`–`NG`)** grading.
- Deterministic Python grading for MCQs & numericals + rubric-guided descriptive evaluation.
- Explainable **Prerequisite Mastery Map** and weakness detection that trace weak topics back to earlier conceptual gaps and generate prioritized recommendations.

### 5. Editorial Day & Obsidian Night Mode (`/settings`)
- Visual-first, low-text UI with `ProgressRing`, `SegmentedBar`, `StatusDots`, and `InfoTip` cues.
- Dedicated Settings page with Day/Night theme, font size/style (`Aa`) scaling, tutor defaults, and conversation deletion.

---

## Architecture & Tech Stack

| Layer | Technology |
| --- | --- |
| **Backend** | Python 3.12+, FastAPI (modular monolith), Pydantic v2, SQLAlchemy 2.x (async), Alembic |
| **Database** | SQLite (local hackathon demo) / PostgreSQL + `pgvector` (Supabase-ready) |
| **AI & Knowledge** | Google Gemini API (multimodal, behind `LLMProvider` abstraction + offline mock fallback), PyMuPDF RAG, Pillow EXIF-stripped image processing |
| **Frontend** | React 18, TypeScript (strict), Vite 6, Tailwind CSS v3, KaTeX, custom 60fps HTML5 Canvas / SVG labs |
| **Testing & Quality** | `pytest` + `pytest-asyncio` + `httpx`, `ruff`, `tsc --noEmit` |

```text
Gyaana/
├── backend/
│   ├── app/
│   │   ├── api/v1/routes/      # auth, students, tutor, assessments, progress, curriculum, roadmap, recommendations
│   │   ├── domain/             # roadmap blueprints, assessments evaluators, weakness analytics
│   │   ├── services/           # tutoring, assessment, analytics, roadmap, demo seed, visual reference
│   │   ├── ai/                 # provider interface, Gemini & mock providers, prompts, orchestration
│   │   ├── knowledge/          # PDF parsing, chunking, embeddings, RAG retrieval
│   │   ├── repositories/       # SQLAlchemy async data access
│   │   └── db/                 # models & Alembic migrations
│   ├── scripts/                # seed_database.py, ingest_curriculum.py
│   └── tests/                  # unit & integration tests
├── frontend/
│   └── src/
│       ├── components/labs/    # 6 interactive NEB STEM simulations + LabPrimitives
│       ├── components/         # TutorPanel, VisualConceptLab, VisualCues, PrerequisiteMasteryMap, AppShell
│       ├── pages/              # Landing, Dashboard, Roadmap, VisualLab, Tutor, Quizzes, Results, Settings, Auth
│       └── context/            # AuthContext, AppearanceContext, ToastContext
└── docker-compose.yml          # Optional local Postgres + pgvector
```

---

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

*(Set `AI_PROVIDER=gemini` and `GEMINI_API_KEY=...` in `backend/.env` for live Google Gemini tutoring, multimodal grading, and exam generation.)*

### Terminal 2 — Frontend UI (`http://localhost:5173`)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` and click **"Try Grade 12 Board Demo"** to launch immediately with real DB-graded NEB Grade 12 quizzes, a populated Prerequisite Mastery Map, Exam Roadmap progress, and prioritized recommendations.

*(On `/auth`, you can also choose the **Grade 11 Demo** or create a **Fresh Account**.)*

---

## Verification Commands

```bash
# Backend lint + tests
cd backend && uv run ruff check . && uv run pytest -v

# Frontend type-check + production build
cd frontend && npx tsc --noEmit && npm run build
```

See [`backend/README.md`](backend/README.md) and [`backend/API_INTEGRATION.md`](backend/API_INTEGRATION.md) for full backend configuration and REST API contracts.
