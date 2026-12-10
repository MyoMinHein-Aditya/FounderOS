"""Idempotent schema migration: creates missing tables, columns and indexes.

Nothing is dropped or rewritten. Run it once before starting a new version:

    python scripts/migrate.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import importlib
import pkgutil

from sqlalchemy import inspect, text

import models
from database.base import Base

for _, module_name, _ in pkgutil.iter_modules(models.__path__):
    importlib.import_module(f"models.{module_name}")


def migrate(engine) -> list:
    """Apply missing schema changes and return a description of each one."""
    changes = []
    with engine.begin() as conn:
        existing = set(inspect(conn).get_table_names())
        for table in Base.metadata.sorted_tables:
            if table.name not in existing:
                table.create(conn)  # includes its indexes
                changes.append(f"created table {table.name}")
                continue

            columns = {c["name"] for c in inspect(conn).get_columns(table.name)}
            for column in table.columns:
                if column.name in columns:
                    continue
                ddl = f"ALTER TABLE {table.name} ADD COLUMN {column.name} {column.type.compile(engine.dialect)}"
                if column.server_default is not None:
                    ddl += f" DEFAULT {column.server_default.arg.text}"
                    if not column.nullable:
                        ddl += " NOT NULL"
                conn.execute(text(ddl))
                changes.append(f"added column {table.name}.{column.name}")

            indexes = {i["name"] for i in inspect(conn).get_indexes(table.name)}
            for index in table.indexes:
                if index.name not in indexes:
                    index.create(conn)
                    changes.append(f"created index {index.name}")
    return changes


if __name__ == "__main__":
    from database.db import engine

    applied = migrate(engine)
    print("\n".join(applied) if applied else "Database schema is already up to date.")
