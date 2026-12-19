"""Repository for persistent student exam roadmap progress."""

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.roadmap import RoadmapProgress


class RoadmapRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def list_for_student_grade(
        self,
        *,
        student_id: uuid.UUID,
        grade_number: int,
    ) -> list[RoadmapProgress]:
        stmt = select(RoadmapProgress).where(
            RoadmapProgress.student_id == student_id,
            RoadmapProgress.grade_number == grade_number,
        )
        result = await self.session.execute(stmt)
        return list(result.scalars().all())

    async def get_unit_progress(
        self,
        *,
        student_id: uuid.UUID,
        grade_number: int,
        subject_code: str,
        unit_slug: str,
    ) -> RoadmapProgress | None:
        stmt = select(RoadmapProgress).where(
            RoadmapProgress.student_id == student_id,
            RoadmapProgress.grade_number == grade_number,
            RoadmapProgress.subject_code == subject_code,
            RoadmapProgress.unit_slug == unit_slug,
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def upsert_unit_progress(
        self,
        *,
        student_id: uuid.UUID,
        grade_number: int,
        subject_code: str,
        unit_slug: str,
        status: str,
        confidence_level: int,
        notes: str | None = None,
    ) -> RoadmapProgress:
        existing = await self.get_unit_progress(
            student_id=student_id,
            grade_number=grade_number,
            subject_code=subject_code,
            unit_slug=unit_slug,
        )
        if existing is None:
            record = RoadmapProgress(
                student_id=student_id,
                grade_number=grade_number,
                subject_code=subject_code,
                unit_slug=unit_slug,
                status=status,
                confidence_level=confidence_level,
                notes=notes,
            )
            self.session.add(record)
        else:
            existing.status = status
            existing.confidence_level = confidence_level
            if notes is not None:
                existing.notes = notes
            record = existing

        await self.session.commit()
        await self.session.refresh(record)
        return record
