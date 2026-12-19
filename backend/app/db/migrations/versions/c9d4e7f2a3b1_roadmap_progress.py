"""Add roadmap_progress table for NEB final exam roadmap milestone tracking.

Revision ID: c9d4e7f2a3b1
Revises: b7e2d9f4c1a8
Create Date: 2026-12-19 21:35:00.000000
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "c9d4e7f2a3b1"
down_revision: str | None = "b7e2d9f4c1a8"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "roadmap_progress",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("student_id", sa.Uuid(), nullable=False),
        sa.Column("grade_number", sa.Integer(), nullable=False),
        sa.Column("subject_code", sa.String(length=32), nullable=False),
        sa.Column("unit_slug", sa.String(length=80), nullable=False),
        sa.Column("status", sa.String(length=24), nullable=False, server_default="not_started"),
        sa.Column("confidence_level", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["student_id"], ["students.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "student_id",
            "grade_number",
            "subject_code",
            "unit_slug",
            name="uq_roadmap_progress_student_unit",
        ),
    )
    op.create_index("ix_roadmap_progress_student_id", "roadmap_progress", ["student_id"])
    op.create_index("ix_roadmap_progress_grade_number", "roadmap_progress", ["grade_number"])
    op.create_index("ix_roadmap_progress_subject_code", "roadmap_progress", ["subject_code"])


def downgrade() -> None:
    op.drop_index("ix_roadmap_progress_subject_code", table_name="roadmap_progress")
    op.drop_index("ix_roadmap_progress_grade_number", table_name="roadmap_progress")
    op.drop_index("ix_roadmap_progress_student_id", table_name="roadmap_progress")
    op.drop_table("roadmap_progress")
