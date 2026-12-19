"""Aggregate all v1 REST routers under /api/v1."""

from fastapi import APIRouter

from app.api.v1.routes import (
    assessments,
    auth,
    curriculum,
    health,
    progress,
    recommendations,
    roadmap,
    students,
    tutor,
)

api_v1_router = APIRouter(prefix="/api/v1")
api_v1_router.include_router(health.router)
api_v1_router.include_router(auth.router)
api_v1_router.include_router(students.router)
api_v1_router.include_router(curriculum.router)
api_v1_router.include_router(tutor.router)
api_v1_router.include_router(assessments.router)
api_v1_router.include_router(progress.router)
api_v1_router.include_router(recommendations.router)
api_v1_router.include_router(roadmap.router)
