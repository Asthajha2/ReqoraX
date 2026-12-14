"""Shared team membership and invitations"""
from alembic import op
import sqlalchemy as sa
revision = "0004_shared_team_workspace"
down_revision = "0003_collaboration"
branch_labels = None
depends_on = None
def upgrade():
    op.create_table("team_members",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("review_id", sa.String(36), sa.ForeignKey("reviews.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("role", sa.String(20), nullable=False, server_default="Member"),
        sa.Column("joined_at", sa.DateTime(timezone=True), nullable=False))
    op.create_index("ix_team_members_review_id", "team_members", ["review_id"])
    op.create_index("ix_team_members_user_id", "team_members", ["user_id"])
    op.create_index("uq_team_member_review_user", "team_members", ["review_id", "user_id"], unique=True)
    op.create_table("team_invitations",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("review_id", sa.String(36), sa.ForeignKey("reviews.id", ondelete="CASCADE"), nullable=False),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("role", sa.String(20), nullable=False, server_default="Member"),
        sa.Column("token", sa.String(100), nullable=False, unique=True),
        sa.Column("invited_by", sa.String(36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("accepted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False))
    op.create_index("ix_team_invitations_review_id", "team_invitations", ["review_id"])
    op.create_index("ix_team_invitations_email", "team_invitations", ["email"])
    op.create_index("ix_team_invitations_token", "team_invitations", ["token"])
def downgrade():
    op.drop_table("team_invitations")
    op.drop_table("team_members")
