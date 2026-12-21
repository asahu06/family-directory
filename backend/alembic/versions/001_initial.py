from alembic import op
import sqlalchemy as sa

revision = "001"
down_revision = None
branch_labels = None
depends_on = None

def upgrade():
    op.create_table("families", sa.Column("id", sa.Integer, primary_key=True), sa.Column("name", sa.String(120), nullable=False))
    op.create_table("people", sa.Column("id", sa.Integer, primary_key=True), sa.Column("family_id", sa.Integer, sa.ForeignKey("families.id"), nullable=False), sa.Column("name", sa.String(120), nullable=False), sa.Column("birth_date", sa.Date), sa.Column("gender", sa.String(40)))
    op.create_table("relationships", sa.Column("id", sa.Integer, primary_key=True), sa.Column("source_id", sa.Integer, sa.ForeignKey("people.id"), nullable=False), sa.Column("target_id", sa.Integer, sa.ForeignKey("people.id"), nullable=False), sa.Column("kind", sa.String(20), nullable=False))

def downgrade():
    op.drop_table("relationships")
    op.drop_table("people")
    op.drop_table("families")
