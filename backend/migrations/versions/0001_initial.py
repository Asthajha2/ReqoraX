"""Initial ReqoraX schema"""
from alembic import op
import sqlalchemy as sa
revision="0001_initial"
down_revision=None
branch_labels=None
depends_on=None
def upgrade():
    op.create_table("users",sa.Column("id",sa.String(36),primary_key=True),sa.Column("name",sa.String(120),nullable=False),sa.Column("email",sa.String(255),nullable=False),sa.Column("password_hash",sa.String(255),nullable=False),sa.Column("created_at",sa.DateTime(timezone=True),nullable=False))
    op.create_index("ix_users_email","users",["email"],unique=True)
    op.create_table("reviews",sa.Column("id",sa.String(36),primary_key=True),sa.Column("owner_id",sa.String(36),sa.ForeignKey("users.id",ondelete="CASCADE"),nullable=False),sa.Column("title",sa.String(180),nullable=False),sa.Column("source_text",sa.Text(),nullable=False),sa.Column("snapshot",sa.JSON(),nullable=False),sa.Column("created_at",sa.DateTime(timezone=True),nullable=False),sa.Column("updated_at",sa.DateTime(timezone=True),nullable=False))
    op.create_index("ix_reviews_owner_id","reviews",["owner_id"])
    op.create_index("ix_reviews_owner_updated","reviews",["owner_id","updated_at"])
    op.create_table("audit_events",sa.Column("id",sa.String(36),primary_key=True),sa.Column("owner_id",sa.String(36),sa.ForeignKey("users.id",ondelete="CASCADE"),nullable=False),sa.Column("review_id",sa.String(36),nullable=True),sa.Column("event_type",sa.String(60),nullable=False),sa.Column("detail",sa.JSON(),nullable=False),sa.Column("created_at",sa.DateTime(timezone=True),nullable=False))
    op.create_index("ix_audit_events_owner_id","audit_events",["owner_id"])
    op.create_index("ix_audit_events_review_id","audit_events",["review_id"])
def downgrade():
    op.drop_table("audit_events"); op.drop_table("reviews"); op.drop_table("users")
