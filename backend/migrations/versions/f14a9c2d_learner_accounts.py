"""Add email/password credentials for learner accounts."""

from alembic import op
import sqlalchemy as sa

revision = "f14a9c2d"
down_revision = "c31f8c77"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("learners", sa.Column("email", sa.String(254), nullable=True))
    op.add_column("learners", sa.Column("password_salt", sa.String(64), nullable=True))
    op.add_column("learners", sa.Column("password_hash", sa.String(128), nullable=True))
    op.create_unique_constraint("ux_learners_email", "learners", ["email"])


def downgrade() -> None:
    op.drop_constraint("ux_learners_email", "learners", type_="unique")
    op.drop_column("learners", "password_hash")
    op.drop_column("learners", "password_salt")
    op.drop_column("learners", "email")
