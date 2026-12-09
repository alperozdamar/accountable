"""Alembic environment. Uses the app's connection when given one, else ACCOUNTABLE_DB."""

from alembic import context

from backend.db import make_engine, metadata

connection = context.config.attributes.get("connection")


def run(conn) -> None:
    context.configure(connection=conn, target_metadata=metadata, render_as_batch=True)
    with context.begin_transaction():
        context.run_migrations()


if connection is not None:
    run(connection)
else:
    with make_engine().begin() as conn:
        run(conn)
