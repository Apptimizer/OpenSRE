"""Rebuild pending_remediations to match the PendingRemediation model.

Revision ID: 20261209_remediations_model
Revises: 20260909_token_disp_name
Create Date: 2026-12-09

The consolidated migration created this table with an older shape
(remediation_id, remediation_type, target_service, ...), while the model and
every route use id, action_type, target, reason, ... So every list, insert and
review failed with a 500 and the table could never hold app-written rows.

The rebuild refuses to run if the table has rows, so nothing is dropped silently.
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "20261209_remediations_model"
down_revision = "20260909_token_disp_name"
branch_labels = None
depends_on = None

TABLE = "pending_remediations"


def _require_empty() -> None:
    count = op.get_bind().execute(sa.text(f"SELECT count(*) FROM {TABLE}")).scalar()
    if count:
        raise RuntimeError(
            f"{TABLE} has {count} row(s); refusing to rebuild it. "
            "Export or migrate them by hand, empty the table, then rerun."
        )


def upgrade() -> None:
    _require_empty()
    op.drop_index("ix_pending_remediations_status", table_name=TABLE)
    op.drop_index("ix_pending_remediations_org_team", table_name=TABLE)
    op.drop_table(TABLE)

    op.create_table(
        TABLE,
        sa.Column("id", sa.String(64), primary_key=True),
        sa.Column("org_id", sa.String(64), nullable=False),
        sa.Column("team_node_id", sa.String(128), nullable=True),
        sa.Column("action_type", sa.String(64), nullable=False),
        sa.Column("target", sa.String(256), nullable=False),
        sa.Column("parameters", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("urgency", sa.String(32), nullable=False, server_default="medium"),
        sa.Column("rollback_action", sa.Text(), nullable=True),
        sa.Column("correlation_id", sa.String(64), nullable=True),
        sa.Column("agent_name", sa.String(64), nullable=True),
        sa.Column("investigation_summary", sa.Text(), nullable=True),
        sa.Column(
            "proposed_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column("proposed_by", sa.String(128), nullable=True),
        sa.Column("status", sa.String(32), nullable=False, server_default="pending"),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("reviewed_by", sa.String(128), nullable=True),
        sa.Column("review_comment", sa.Text(), nullable=True),
        sa.Column("executed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "execution_result", postgresql.JSONB(astext_type=sa.Text()), nullable=True
        ),
        sa.Column("execution_error", sa.Text(), nullable=True),
        sa.Column(
            "rolled_back", sa.Boolean(), nullable=False, server_default=sa.false()
        ),
        sa.Column("rollback_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "rollback_result", postgresql.JSONB(astext_type=sa.Text()), nullable=True
        ),
    )
    op.create_index("ix_pending_remediations_org_id", TABLE, ["org_id"])
    op.create_index("ix_pending_remediations_status", TABLE, ["status"])


def downgrade() -> None:
    _require_empty()
    op.drop_index("ix_pending_remediations_status", table_name=TABLE)
    op.drop_index("ix_pending_remediations_org_id", table_name=TABLE)
    op.drop_table(TABLE)

    op.create_table(
        TABLE,
        sa.Column("remediation_id", sa.String(64), nullable=False),
        sa.Column("org_id", sa.String(64), nullable=False),
        sa.Column("team_node_id", sa.String(128), nullable=False),
        sa.Column("agent_run_id", sa.String(64), nullable=True),
        sa.Column("remediation_type", sa.String(64), nullable=False),
        sa.Column("target_service", sa.String(128), nullable=True),
        sa.Column("target_resource", sa.String(256), nullable=True),
        sa.Column(
            "action_payload", postgresql.JSONB(astext_type=sa.Text()), nullable=False
        ),
        sa.Column("justification", sa.Text(), nullable=True),
        sa.Column("risk_level", sa.String(32), nullable=True),
        sa.Column("requested_by", sa.String(128), nullable=False),
        sa.Column(
            "requested_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column(
            "status", sa.String(32), nullable=False, server_default=sa.text("'pending'")
        ),
        sa.Column("reviewed_by", sa.String(128), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("review_comment", sa.Text(), nullable=True),
        sa.Column("executed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "execution_result", postgresql.JSONB(astext_type=sa.Text()), nullable=True
        ),
        sa.PrimaryKeyConstraint("remediation_id"),
        sa.ForeignKeyConstraint(
            ["org_id", "team_node_id"],
            ["org_nodes.org_id", "org_nodes.node_id"],
            ondelete="CASCADE",
        ),
    )
    op.create_index(
        "ix_pending_remediations_org_team", TABLE, ["org_id", "team_node_id"]
    )
    op.create_index("ix_pending_remediations_status", TABLE, ["status"])
