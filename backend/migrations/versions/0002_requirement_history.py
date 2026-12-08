"""Queryable requirement records and requirement change history"""
from alembic import op
import sqlalchemy as sa
revision="0002_requirement_history"
down_revision="0001_initial"
branch_labels=None
depends_on=None
def upgrade():
    op.create_table("requirements",
      sa.Column("id",sa.String(36),primary_key=True),
      sa.Column("review_id",sa.String(36),sa.ForeignKey("reviews.id",ondelete="CASCADE"),nullable=False),
      sa.Column("client_item_id",sa.String(40),nullable=False),sa.Column("label",sa.String(30),nullable=False),
      sa.Column("text",sa.Text(),nullable=False),sa.Column("quote",sa.Text(),nullable=True),
      sa.Column("category",sa.String(40),nullable=False),sa.Column("priority",sa.String(20),nullable=False),
      sa.Column("source",sa.String(40),nullable=False),sa.Column("dismissed",sa.Boolean(),nullable=False),
      sa.Column("payload",sa.JSON(),nullable=False),sa.Column("created_at",sa.DateTime(timezone=True),nullable=False),
      sa.Column("updated_at",sa.DateTime(timezone=True),nullable=False))
    op.create_index("ix_requirements_review_id","requirements",["review_id"])
    op.create_index("uq_requirement_review_item","requirements",["review_id","client_item_id"],unique=True)
    op.create_table("requirement_events",
      sa.Column("id",sa.String(36),primary_key=True),
      sa.Column("requirement_id",sa.String(36),sa.ForeignKey("requirements.id",ondelete="CASCADE"),nullable=False),
      sa.Column("event_type",sa.String(60),nullable=False),sa.Column("before_value",sa.JSON(),nullable=True),
      sa.Column("after_value",sa.JSON(),nullable=False),sa.Column("created_at",sa.DateTime(timezone=True),nullable=False))
    op.create_index("ix_requirement_events_requirement_id","requirement_events",["requirement_id"])
def downgrade():
    op.drop_table("requirement_events"); op.drop_table("requirements")
