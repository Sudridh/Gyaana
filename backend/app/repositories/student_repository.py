"""Student profile repository."""

import uuid

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.models.student import Student, StudentSubject


class StudentRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get_by_id(self, student_id: uuid.UUID) -> Student | None:
        stmt = (
            select(Student)
            .execution_options(populate_existing=True)
            .options(
                selectinload(Student.grade),
                selectinload(Student.subject_enrollments).selectinload(StudentSubject.subject),
            )
            .where(Student.id == student_id)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_by_auth_user_id(self, auth_user_id: uuid.UUID) -> Student | None:
        stmt = (
            select(Student)
            .options(
                selectinload(Student.grade),
                selectinload(Student.subject_enrollments).selectinload(StudentSubject.subject),
            )
            .where(Student.auth_user_id == auth_user_id)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def create(
        self,
        *,
        auth_user_id: uuid.UUID,
        display_name: str,
        grade_id: uuid.UUID,
        stream: str,
        preferred_language: str,
        learning_level: str,
        academic_goals: list[str],
        subject_ids: list[uuid.UUID],
    ) -> Student:
        student = Student(
            auth_user_id=auth_user_id,
            display_name=display_name.strip(),
            grade_id=grade_id,
            stream=stream,
            preferred_language=preferred_language,
            learning_level=learning_level,
            academic_goals=academic_goals,
        )
        self.session.add(student)
        await self.session.flush()

        for subject_id in dict.fromkeys(subject_ids):
            self.session.add(StudentSubject(student_id=student.id, subject_id=subject_id))
        await self.session.flush()
        return await self.get_by_id(student.id)  # type: ignore[return-value]

    async def replace_subjects(self, student_id: uuid.UUID, subject_ids: list[uuid.UUID]) -> None:
        await self.session.execute(
            delete(StudentSubject).where(StudentSubject.student_id == student_id)
        )
        for subject_id in dict.fromkeys(subject_ids):
            self.session.add(StudentSubject(student_id=student_id, subject_id=subject_id))
        await self.session.flush()
