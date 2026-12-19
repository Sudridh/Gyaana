"""Pytest fixtures providing isolated async in-memory SQLite DB and FastAPI test client."""

import sys
import uuid
from collections.abc import AsyncGenerator
from pathlib import Path

import httpx
import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.ai.providers.mock_provider import MockLLMProvider  # noqa: E402
from app.api.v1.deps import get_provider_dep, get_settings_dep  # noqa: E402
from app.core.config import Settings  # noqa: E402
from app.db.base import Base  # noqa: E402
from app.db.models import *  # noqa: E402, F403
from app.db.models.curriculum import CurriculumGrade, Subject, Topic  # noqa: E402
from app.db.session import create_engine_for_url, get_db_session  # noqa: E402
from app.knowledge.ingestion import ingest_document_file  # noqa: E402
from app.main import create_app  # noqa: E402
from scripts.seed_database import seed_curriculum  # noqa: E402


@pytest.fixture
def test_settings() -> Settings:
    return Settings(
        app_env="test",
        database_url="sqlite+aiosqlite:///:memory:",
        auth_mode="hybrid",
        jwt_secret_key="test-secret-key-for-unit-and-integration-tests-32chars",
        supabase_jwt_secret="test-supabase-jwt-secret-key-32-characters-long",
        ai_provider="mock",
        enable_web_visuals=False,
        rate_limit_enabled=False,
        rag_min_similarity=0.10,
    )


@pytest.fixture
async def db_session(test_settings: Settings) -> AsyncGenerator[AsyncSession, None]:
    engine = create_engine_for_url(test_settings.database_url)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    factory = async_sessionmaker(
        bind=engine, class_=AsyncSession, expire_on_commit=False, autoflush=False
    )
    async with factory() as session:
        yield session

    await engine.dispose()


@pytest.fixture
async def seeded_session(db_session: AsyncSession, test_settings: Settings) -> AsyncSession:
    await seed_curriculum(db_session)
    provider = MockLLMProvider()

    grade_11 = (
        await db_session.execute(select(CurriculumGrade).where(CurriculumGrade.grade_number == 11))
    ).scalar_one()
    phy = (
        await db_session.execute(
            select(Subject).where(Subject.grade_id == grade_11.id, Subject.code == "PHY-11")
        )
    ).scalar_one()
    math = (
        await db_session.execute(
            select(Subject).where(Subject.grade_id == grade_11.id, Subject.code == "MATH-11")
        )
    ).scalar_one()

    await ingest_document_file(
        session=db_session,
        provider=provider,
        settings=test_settings,
        file_path=BACKEND_ROOT / "data" / "curriculum" / "grade11_physics_mechanics.md",
        title="Grade 11 Physics — Mechanics Open Study Notes (Demo)",
        source_type="open_study_note",
        license_note="Original demo note.",
        grade_id=grade_11.id,
        subject_id=phy.id,
        stream="science",
        language="en",
    )
    await ingest_document_file(
        session=db_session,
        provider=provider,
        settings=test_settings,
        file_path=BACKEND_ROOT / "data" / "curriculum" / "grade11_math_calculus_algebra.md",
        title="Grade 11 Mathematics — Algebra and Calculus Open Study Notes (Demo)",
        source_type="open_study_note",
        license_note="Original demo note.",
        grade_id=grade_11.id,
        subject_id=math.id,
        stream="science",
        language="en",
    )
    return db_session


@pytest.fixture
async def client(
    seeded_session: AsyncSession, test_settings: Settings
) -> AsyncGenerator[httpx.AsyncClient, None]:
    app = create_app(test_settings)
    mock_provider = MockLLMProvider()

    async def _override_db() -> AsyncGenerator[AsyncSession, None]:
        yield seeded_session

    app.dependency_overrides[get_db_session] = _override_db
    app.dependency_overrides[get_settings_dep] = lambda: test_settings
    app.dependency_overrides[get_provider_dep] = lambda: mock_provider

    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as async_client:
        yield async_client


@pytest.fixture
async def curriculum_refs(seeded_session: AsyncSession) -> dict:
    grade_11 = (
        await seeded_session.execute(
            select(CurriculumGrade).where(CurriculumGrade.grade_number == 11)
        )
    ).scalar_one()
    phy = (
        await seeded_session.execute(
            select(Subject).where(Subject.grade_id == grade_11.id, Subject.code == "PHY-11")
        )
    ).scalar_one()
    math = (
        await seeded_session.execute(
            select(Subject).where(Subject.grade_id == grade_11.id, Subject.code == "MATH-11")
        )
    ).scalar_one()
    topics = (await seeded_session.execute(select(Topic))).scalars().all()
    topic_by_slug = {t.slug: t for t in topics}
    return {
        "grade_11": grade_11,
        "physics": phy,
        "math": math,
        "topics": topic_by_slug,
    }


async def register_and_create_student(
    client: httpx.AsyncClient,
    curriculum_refs: dict,
    *,
    email: str | None = None,
    display_name: str = "Sita Gurung",
    preferred_language: str = "en",
) -> tuple[dict[str, str], dict]:
    addr = email or f"student_{uuid.uuid4().hex[:8]}@gyaana.edu.np"
    reg = await client.post(
        "/api/v1/auth/register",
        json={"email": addr, "password": "SecurePassword123!", "full_name": display_name},
    )
    assert reg.status_code == 201, reg.text
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    student_resp = await client.post(
        "/api/v1/students",
        headers=headers,
        json={
            "display_name": display_name,
            "grade_id": str(curriculum_refs["grade_11"].id),
            "stream": "science",
            "subject_ids": [str(curriculum_refs["physics"].id), str(curriculum_refs["math"].id)],
            "preferred_language": preferred_language,
            "learning_level": "intermediate",
            "academic_goals": ["Improve Mechanics problem solving"],
        },
    )
    assert student_resp.status_code == 201, student_resp.text
    return headers, student_resp.json()
