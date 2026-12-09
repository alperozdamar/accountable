from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import inspect

from backend.db import make_engine, metadata, migrate


def _diff(engine):
    with engine.connect() as conn:
        ctx = MigrationContext.configure(conn, opts={"compare_type": True, "compare_server_default": True})
        return compare_metadata(ctx, metadata)


def _schema(engine):
    insp = inspect(engine)
    return {
        name: [(c["name"], str(c["type"]), c["nullable"]) for c in insp.get_columns(name)]
        for name in insp.get_table_names()
    }


def test_migrations_build_the_tables_in_db_py(tmp_path):
    engine = make_engine(tmp_path / "empty.db")
    migrate(engine)
    assert _diff(engine) == []
    tables = set(inspect(engine).get_table_names())
    assert {"organizations", "contacts", "deals", "activities", "alembic_version"} <= tables


def test_migrations_match_create_all_column_for_column(tmp_path):
    migrated = make_engine(tmp_path / "migrated.db")
    migrate(migrated)
    created = make_engine(tmp_path / "created.db")
    metadata.create_all(created)
    m, c = _schema(migrated), _schema(created)
    m.pop("alembic_version")
    assert m == c


def test_running_twice_changes_nothing(tmp_path):
    engine = make_engine(tmp_path / "twice.db")
    migrate(engine)
    before = _schema(engine)
    migrate(engine)
    assert _schema(engine) == before
    assert _diff(engine) == []


def test_foreign_keys_are_on(tmp_path):
    engine = make_engine(tmp_path / "fk.db")
    with engine.connect() as conn:
        assert conn.exec_driver_sql("PRAGMA foreign_keys").scalar() == 1
