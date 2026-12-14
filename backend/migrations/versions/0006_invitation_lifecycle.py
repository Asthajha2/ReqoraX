"""Add invitation expiry and revocation lifecycle fields."""
from alembic import op
import sqlalchemy as sa
revision = "0006_invitation_lifecycle"
down_revision = "0005_user_profile_pin"
branch_labels = None
depends_on = None

def upgrade():
    op.add_column("team_invitations", sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("team_invitations", sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True))

def downgrade():
    op.drop_column("team_invitations", "revoked_at")
    op.drop_column("team_invitations", "expires_at")
