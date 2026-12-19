"""Student profile and learning context orchestration service."""

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictError, NotFoundError, ValidationError
from app.db.models.student import Student
from app.domain.students.context import StudentLearningContext
from app.repositories.curriculum_repository import CurriculumRepository
from app.repositories.student_repository import StudentRepository
from app.schemas.student import (
    StudentCreateRequest,
    StudentResponse,
    StudentSubjectSummary,
    StudentUpdateRequest,
)


def _to_student_response(student: Student) -> StudentResponse:
    subjects = [
        StudentSubjectSummary.model_validate(enrollment.subject)
        for enrollment in student.subject_enrollments
        if enrollment.subject is not None
    ]
    return StudentResponse(
        id=student.id,
        auth_user_id=student.auth_user_id,
        display_name=student.display_name,
        grade_id=student.grade_id,
        grade_number=student.grade.grade_number,
        grade_name=student.grade.name,
        stream=student.stream,
        preferred_language=student.preferred_language,
        learning_level=student.learning_level,
        academic_goals=student.academic_goals,
        subjects=subjects,
        created_at=student.created_at,
        updated_at=student.updated_at,
    )


class StudentService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.students = StudentRepository(session)
        self.curriculum = CurriculumRepository(session)

    async def create_profile(
        self, auth_user_id: uuid.UUID, payload: StudentCreateRequest
    ) -> StudentResponse:
        existing = await self.students.get_by_auth_user_id(auth_user_id)
        if existing is not None:
            raise ConflictError("Student profile already exists for this user.")

        grade = await self.curriculum.get_grade_by_id(payload.grade_id)
        if grade is None:
            raise NotFoundError("Selected curriculum grade was not found.")

        if payload.stream.value not in grade.available_streams:
            raise ValidationError(
                f"Stream '{payload.stream.value}' is not available for {grade.name}.",
                details={"available_streams": grade.available_streams},
            )

        if payload.subject_ids:
            found_subjects = await self.curriculum.get_subjects_by_ids(payload.subject_ids)
            found_ids = {s.id for s in found_subjects}
            missing = [str(sid) for sid in payload.subject_ids if sid not in found_ids]
            if missing:
                raise ValidationError(
                    "One or more subject IDs were not found.",
                    details={"missing_subject_ids": missing},
                )

        student = await self.students.create(
            auth_user_id=auth_user_id,
            display_name=payload.display_name,
            grade_id=payload.grade_id,
            stream=payload.stream.value,
            preferred_language=payload.preferred_language.value,
            learning_level=payload.learning_level.value,
            academic_goals=payload.academic_goals,
            subject_ids=payload.subject_ids,
        )
        await self.session.commit()
        return _to_student_response(student)

    async def get_profile_by_auth_user(self, auth_user_id: uuid.UUID) -> StudentResponse:
        student = await self.students.get_by_auth_user_id(auth_user_id)
        if student is None:
            raise NotFoundError("Student profile not found. Create one via POST /api/v1/students.")
        return _to_student_response(student)

    async def get_student_model_by_auth_user(self, auth_user_id: uuid.UUID) -> Student:
        student = await self.students.get_by_auth_user_id(auth_user_id)
        if student is None:
            raise NotFoundError("Student profile not found. Create one via POST /api/v1/students.")
        return student

    async def update_profile(
        self, auth_user_id: uuid.UUID, payload: StudentUpdateRequest
    ) -> StudentResponse:
        student = await self.students.get_by_auth_user_id(auth_user_id)
        if student is None:
            raise NotFoundError("Student profile not found.")

        target_grade = student.grade
        if payload.grade_id is not None:
            found_grade = await self.curriculum.get_grade_by_id(payload.grade_id)
            if found_grade is None:
                raise NotFoundError("Selected curriculum grade was not found.")
            student.grade_id = found_grade.id
            target_grade = found_grade

        target_stream = payload.stream.value if payload.stream is not None else student.stream
        if target_stream not in target_grade.available_streams:
            raise ValidationError(
                f"Stream '{target_stream}' is not available for {target_grade.name}.",
                details={"available_streams": target_grade.available_streams},
            )
        student.stream = target_stream

        if payload.display_name is not None:
            student.display_name = payload.display_name.strip()
        if payload.preferred_language is not None:
            student.preferred_language = payload.preferred_language.value
        if payload.learning_level is not None:
            student.learning_level = payload.learning_level.value
        if payload.academic_goals is not None:
            student.academic_goals = payload.academic_goals

        if payload.subject_ids is not None:
            found_subjects = await self.curriculum.get_subjects_by_ids(payload.subject_ids)
            found_ids = {s.id for s in found_subjects}
            missing = [str(sid) for sid in payload.subject_ids if sid not in found_ids]
            if missing:
                raise ValidationError(
                    "One or more subject IDs were not found.",
                    details={"missing_subject_ids": missing},
                )
            await self.students.replace_subjects(student.id, payload.subject_ids)

        await self.session.commit()
        refreshed = await self.students.get_by_id(student.id)
        assert refreshed is not None
        return _to_student_response(refreshed)

    @staticmethod
    def build_learning_context(
        student: Student,
        *,
        weak_topics: list[str] | None = None,
        active_subject: str | None = None,
        active_chapter: str | None = None,
        active_topic: str | None = None,
    ) -> StudentLearningContext:
        subject_names = [
            e.subject.name for e in student.subject_enrollments if e.subject is not None
        ]
        return StudentLearningContext(
            student_id=student.id,
            display_name=student.display_name,
            grade_number=student.grade.grade_number,
            grade_name=student.grade.name,
            stream=student.stream,
            preferred_language=student.preferred_language,
            learning_level=student.learning_level,
            subjects=subject_names,
            academic_goals=student.academic_goals,
            weak_topics=weak_topics or [],
            active_subject=active_subject,
            active_chapter=active_chapter,
            active_topic=active_topic,
        )
