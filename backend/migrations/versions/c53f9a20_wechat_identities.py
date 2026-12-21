"""Associate WeChat identities with existing learners."""
from alembic import op
import sqlalchemy as sa

revision = "c53f9a20"
down_revision = "b42e7d19"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "wechat_identities",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("appid", sa.String(64), nullable=False),
        sa.Column("openid", sa.String(128), nullable=False),
        sa.Column("learner_id", sa.Integer(), sa.ForeignKey("learners.id", ondelete="CASCADE"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("appid", "openid", name="ux_wechat_app_openid"),
        sa.UniqueConstraint("appid", "learner_id", name="ux_wechat_app_learner"),
    )
    op.create_index("ix_wechat_identities_learner_id", "wechat_identities", ["learner_id"])


def downgrade() -> None:
    op.drop_table("wechat_identities")
