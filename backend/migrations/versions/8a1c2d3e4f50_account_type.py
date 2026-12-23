"""account type on users

Revision ID: 8a1c2d3e4f50
Revises: 57e3fe0df812
Create Date: 2026-12-23 00:00:00.000000
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "8a1c2d3e4f50"
down_revision: Union[str, None] = "57e3fe0df812"
branch_labels: Union[Sequence[str], None] = None
depends_on: Union[Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("account_type", sa.String(length=10), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "account_type")
