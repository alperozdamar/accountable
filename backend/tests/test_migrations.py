import io
from pathlib import Path

import pytest
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from sqlalchemy import inspect
from sqlalchemy.exc import IntegrityError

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


WHO_ADDED_COLUMNS = {"created_by_id", "created_by_email", "updated_by_id", "updated_by_email"}
RECORD_TABLES = ("organizations", "contacts", "deals", "activities")


def _column_names(engine, table):
    return {c["name"] for c in inspect(engine).get_columns(table)}


def test_second_migration_adds_the_who_added_columns_to_the_first_tables(tmp_path):
    engine = make_engine(tmp_path / "upgrade.db")
    migrate(engine, "0001")
    for table in RECORD_TABLES:
        assert not WHO_ADDED_COLUMNS & _column_names(engine, table)
    before = {t: _column_names(engine, t) for t in RECORD_TABLES}
    migrate(engine)
    for table in RECORD_TABLES:
        assert _column_names(engine, table) == before[table] | WHO_ADDED_COLUMNS


def test_a_lower_case_name_is_refused_next_to_the_same_name(tmp_path):
    engine = make_engine(tmp_path / "unique.db")
    migrate(engine)
    insert = "INSERT INTO organizations (name, website, industry, notes) VALUES (:name, '', '', '')"
    with engine.begin() as conn:
        conn.exec_driver_sql(insert.replace(":name", "'Acme'"))
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.exec_driver_sql(insert.replace(":name", "'acme'"))


def _postgres_sql() -> str:
    cfg = Config()
    cfg.set_main_option("script_location", str(Path(__file__).parents[1] / "migrations"))
    cfg.set_main_option("sqlalchemy.url", "postgresql+psycopg://")
    cfg.output_buffer = io.StringIO()
    command.upgrade(cfg, "head", sql=True)
    return cfg.output_buffer.getvalue()


def test_postgres_sql_has_no_sqlite_only_features():
    sql = _postgres_sql()
    assert "CREATE TABLE organizations" in sql
    assert "created_by_email" in sql
    assert "NOCASE" not in sql
    assert "PRAGMA" not in sql
    assert "lower(name)" in sql
    assert "DEFAULT false" in sql
