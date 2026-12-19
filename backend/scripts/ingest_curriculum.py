"""CLI script to ingest demo study notes or custom PDF/MD/TXT curriculum files into RAG."""

import argparse
import asyncio
import sys
from pathlib import Path

from sqlalchemy import select

BACKEND_ROOT = Path(__file__).resolve().parent.parent
if str(BACKEND_ROOT) not in sys.path:
    sys.path.insert(0, str(BACKEND_ROOT))

from app.ai.providers.factory import create_llm_provider  # noqa: E402
from app.core.config import get_settings  # noqa: E402
from app.db.models.curriculum import CurriculumGrade, Subject  # noqa: E402
from app.db.session import dispose_db, get_session_factory, init_db  # noqa: E402
from app.knowledge.ingestion import ingest_document_file  # noqa: E402

DEMO_LICENSE_NOTE = (
    "Original open educational study notes created for Gyaana hackathon demo and testing. "
    "Not a copyrighted NEB textbook extract."
)


async def _lookup_grade_subject(session, grade_number: int | None, subject_code: str | None):
    grade_id = None
    subject_id = None
    if grade_number is not None:
        g_res = await session.execute(
            select(CurriculumGrade).where(CurriculumGrade.grade_number == grade_number)
        )
        grade = g_res.scalar_one_or_none()
        if grade is not None:
            grade_id = grade.id
            if subject_code:
                s_res = await session.execute(
                    select(Subject).where(
                        Subject.grade_id == grade.id, Subject.code == subject_code
                    )
                )
                subj = s_res.scalar_one_or_none()
                if subj is not None:
                    subject_id = subj.id
    return grade_id, subject_id


async def ingest_demo_dataset() -> None:
    settings = get_settings()
    provider = create_llm_provider(settings)
    init_db(settings)

    demo_files = [
        {
            "path": BACKEND_ROOT / "data" / "curriculum" / "grade11_physics_mechanics.md",
            "title": "Grade 11 Physics — Mechanics Open Study Notes (Demo)",
            "grade_number": 11,
            "subject_code": "PHY-11",
            "stream": "science",
            "language": "en",
        },
        {
            "path": BACKEND_ROOT / "data" / "curriculum" / "grade11_math_calculus_algebra.md",
            "title": "Grade 11 Mathematics — Algebra and Calculus Open Study Notes (Demo)",
            "grade_number": 11,
            "subject_code": "MATH-11",
            "stream": "science",
            "language": "en",
        },
        {
            "path": BACKEND_ROOT / "data" / "curriculum" / "grade11_chemistry_foundations.md",
            "title": "Grade 11 Chemistry — Foundations Open Study Notes (Demo)",
            "grade_number": 11,
            "subject_code": "CHE-11",
            "stream": "science",
            "language": "en",
        },
        {
            "path": BACKEND_ROOT / "data" / "curriculum" / "grade10_see_science_core.md",
            "title": "Grade 10 (SEE) Science — Core Open Study Notes (Demo)",
            "grade_number": 10,
            "subject_code": "SCI-10",
            "stream": "general",
            "language": "en",
        },
    ]

    try:
        session_factory = get_session_factory()
        async with session_factory() as session:
            for item in demo_files:
                grade_id, subject_id = await _lookup_grade_subject(
                    session, item["grade_number"], item["subject_code"]
                )
                result = await ingest_document_file(
                    session=session,
                    provider=provider,
                    settings=settings,
                    file_path=item["path"],
                    title=item["title"],
                    source_type="open_study_note",
                    license_note=DEMO_LICENSE_NOTE,
                    grade_id=grade_id,
                    subject_id=subject_id,
                    stream=item["stream"],
                    language=item["language"],
                )
                status = (
                    "skipped (already ingested)"
                    if result.skipped_duplicate
                    else f"ingested {result.chunks_created} chunks"
                )
                print(f"[{status}] {item['title']} (provider={provider.provider_mode})")
    finally:
        await dispose_db()


async def ingest_single_file(args: argparse.Namespace) -> None:
    settings = get_settings()
    provider = create_llm_provider(settings)
    init_db(settings)
    try:
        session_factory = get_session_factory()
        async with session_factory() as session:
            grade_id, subject_id = await _lookup_grade_subject(
                session, args.grade, args.subject_code
            )
            result = await ingest_document_file(
                session=session,
                provider=provider,
                settings=settings,
                file_path=Path(args.file),
                title=args.title,
                source_type=args.source_type,
                license_note=args.license_note,
                grade_id=grade_id,
                subject_id=subject_id,
                stream=args.stream,
                language=args.language,
            )
            status = (
                "skipped (duplicate hash)"
                if result.skipped_duplicate
                else f"ingested {result.chunks_created} chunks"
            )
            print(f"[{status}] {args.title} (doc_id={result.document.id})")
    finally:
        await dispose_db()


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Ingest curriculum PDFs or study notes into Gyaana RAG."
    )
    parser.add_argument("--file", help="Path to a specific .pdf, .md, or .txt file to ingest.")
    parser.add_argument("--title", help="Display title for the ingested document.")
    parser.add_argument("--grade", type=int, help="Grade number (e.g., 11).")
    parser.add_argument("--subject-code", help="Subject code (e.g., PHY-11).")
    parser.add_argument("--stream", default="science", help="Academic stream (e.g., science).")
    parser.add_argument("--language", default="en", help="Document language code (default: en).")
    parser.add_argument(
        "--source-type", default="open_study_note", help="Source classification label."
    )
    parser.add_argument("--license-note", default=None, help="License/permission attribution note.")
    args = parser.parse_args()

    if args.file:
        if not args.title:
            parser.error("--title is required when using --file.")
        asyncio.run(ingest_single_file(args))
    else:
        asyncio.run(ingest_demo_dataset())


if __name__ == "__main__":
    main()
