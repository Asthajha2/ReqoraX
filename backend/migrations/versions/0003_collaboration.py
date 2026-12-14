"""Round 3 collaboration portal and intake"""
from alembic import op
import sqlalchemy as sa
revision = "0003_collaboration"
down_revision = "0002_requirement_history"
branch_labels = None
depends_on = None
def upgrade():
    op.create_table("collaborations",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("review_id", sa.String(36), sa.ForeignKey("reviews.id", ondelete="CASCADE"), nullable=False, unique=True),
        sa.Column("share_token", sa.String(80), nullable=False, unique=True),
        sa.Column("intake_token", sa.String(80), nullable=False, unique=True),
        sa.Column("comments", sa.JSON(), nullable=False),
        sa.Column("assignments", sa.JSON(), nullable=False),
        sa.Column("approval", sa.JSON(), nullable=False),
        sa.Column("inbox", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False))
    op.create_index("ix_collaborations_review_id", "collaborations", ["review_id"])
    op.create_index("ix_collaborations_share_token", "collaborations", ["share_token"])
    op.create_index("ix_collaborations_intake_token", "collaborations", ["intake_token"])
def downgrade():
    op.drop_table("collaborations")
