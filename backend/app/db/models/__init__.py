"""Export all ORM models so Alembic metadata discovers every table."""

from app.db.models.analytics import LearningRecommendation, TopicPerformance
from app.db.models.assessment import (
    AnswerOption,
    Assessment,
    AssessmentResult,
    Question,
    StudentAnswer,
)
from app.db.models.conversation import Conversation, Message
from app.db.models.curriculum import (
    Chapter,
    CurriculumGrade,
    LearningObjective,
    Subject,
    Topic,
)
from app.db.models.knowledge import CurriculumDocument, KnowledgeChunk
from app.db.models.roadmap import RoadmapProgress
from app.db.models.student import Student, StudentSubject
from app.db.models.user import User

__all__ = [
    "AnswerOption",
    "Assessment",
    "AssessmentResult",
    "Chapter",
    "Conversation",
    "CurriculumDocument",
    "CurriculumGrade",
    "KnowledgeChunk",
    "LearningObjective",
    "LearningRecommendation",
    "Message",
    "Question",
    "RoadmapProgress",
    "Student",
    "StudentAnswer",
    "StudentSubject",
    "Subject",
    "Topic",
    "TopicPerformance",
    "User",
]
