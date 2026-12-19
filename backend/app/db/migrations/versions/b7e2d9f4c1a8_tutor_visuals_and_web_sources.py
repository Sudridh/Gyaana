"""Add visual references and web sources JSON columns to messages.

Revision ID: b7e2d9f4c1a8
Revises: a4f8b2c1d9e0
Create Date: 2026-12-19 19:26:00.000000
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "b7e2d9f4c1a8"
down_revision: str | None = "a4f8b2c1d9e0"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "messages",
        sa.Column("visual_references_json", sa.JSON(), nullable=False, server_default="[]"),
    )
    op.add_column(
        "messages",
        sa.Column("web_sources_json", sa.JSON(), nullable=False, server_default="[]"),
    )


def downgrade() -> None:
    op.drop_column("messages", "web_sources_json")
    op.drop_column("messages", "visual_references_json")
