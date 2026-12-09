"""The pending_remediations rebuild must match the model and never drop rows."""

import importlib.util
from pathlib import Path
from types import SimpleNamespace

import pytest

from src.db.models import PendingRemediation

MIGRATION = (
    Path(__file__).resolve().parents[1]
    / "alembic/versions/20261209_pending_remediations_model.py"
)


def _load(row_count: int):
    spec = importlib.util.spec_from_file_location("remediations_migration", MIGRATION)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    created = {}

    def create_table(name, *cols, **_):
        created[name] = cols

    bind = SimpleNamespace(
        execute=lambda *_: SimpleNamespace(scalar=lambda: row_count)
    )
    mod.op = SimpleNamespace(
        get_bind=lambda: bind,
        drop_index=lambda *a, **k: None,
        drop_table=lambda *a, **k: None,
        create_index=lambda *a, **k: None,
        create_table=create_table,
    )
    return mod, created


def test_upgrade_creates_exactly_the_model_columns():
    mod, created = _load(row_count=0)
    mod.upgrade()
    cols = {c.name: c for c in created["pending_remediations"] if hasattr(c, "name")}
    model = PendingRemediation.__table__.columns
    assert set(cols) == {c.name for c in model}
    for c in model:
        assert cols[c.name].nullable == c.nullable, c.name


def test_rebuild_refuses_when_rows_exist():
    mod, _ = _load(row_count=3)
    with pytest.raises(RuntimeError, match="refusing"):
        mod.upgrade()
    with pytest.raises(RuntimeError, match="refusing"):
        mod.downgrade()
