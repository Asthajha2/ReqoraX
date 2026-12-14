"""Add editable user profile and optional PIN lock"""
from alembic import op
import sqlalchemy as sa
revision = "0005_user_profile_pin"
down_revision = "0004_shared_team_workspace"
branch_labels = None
depends_on = None
def upgrade():
    op.add_column("users", sa.Column("position", sa.String(120), nullable=False, server_default=""))
    op.add_column("users", sa.Column("bio", sa.Text(), nullable=False, server_default=""))
    op.add_column("users", sa.Column("avatar_data", sa.Text(), nullable=True))
    op.add_column("users", sa.Column("pin_hash", sa.String(255), nullable=True))
def downgrade():
    op.drop_column("users", "pin_hash")
    op.drop_column("users", "avatar_data")
    op.drop_column("users", "bio")
    op.drop_column("users", "position")
