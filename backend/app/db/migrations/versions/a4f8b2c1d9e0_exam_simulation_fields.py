"""Add NEB exam simulation fields to assessments and questions.

Revision ID: a4f8b2c1d9e0
Revises: cd6c0c98ac44
Create Date: 2026-12-19 18:35:00.000000
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "a4f8b2c1d9e0"
down_revision: str | None = "cd6c0c98ac44"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "assessments",
        sa.Column("exam_mode", sa.String(length=32), nullable=False, server_default="practice"),
    )
    op.add_column(
        "assessments",
        sa.Column("time_limit_minutes", sa.Integer(), nullable=True),
    )
    op.add_column(
        "questions",
        sa.Column("section_group", sa.String(length=24), nullable=True),
    )
    op.add_column(
        "questions",
        sa.Column("pyq_pattern_tag", sa.String(length=140), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("questions", "pyq_pattern_tag")
    op.drop_column("questions", "section_group")
    op.drop_column("assessments", "time_limit_minutes")
    op.drop_column("assessments", "exam_mode")
