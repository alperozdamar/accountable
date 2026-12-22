"""Alembic environment. Uses the app's connection when given one, else ACCOUNTABLE_DB.

Offline mode (`--sql`) writes the SQL for the dialect in `sqlalchemy.url` without connecting.
"""

from alembic import context

from backend.db import make_engine, metadata

connection = context.config.attributes.get("connection")


def run(conn) -> None:
    context.configure(connection=conn, target_metadata=metadata, render_as_batch=True)
    with context.begin_transaction():
        context.run_migrations()


def run_offline() -> None:
    context.configure(url=context.config.get_main_option("sqlalchemy.url"), literal_binds=True)
    with context.begin_transaction():
        context.run_migrations()


if context.is_offline_mode():
    run_offline()
elif connection is not None:
    run(connection)
else:
    with make_engine().begin() as conn:
        run(conn)
