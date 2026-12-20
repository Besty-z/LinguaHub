"""Create and seed the dedicated local E2E database."""

import os

import psycopg
from psycopg import sql
from alembic import command
from alembic.config import Config
from sqlalchemy.engine import make_url

E2E_DATABASE_NAME = "lingualab_el_e2e"


def main() -> None:
    database_url = os.environ.get("E2E_DATABASE_URL")
    if not database_url:
        raise RuntimeError("E2E_DATABASE_URL must point to the dedicated E2E database")
    target = make_url(database_url)
    if target.database != E2E_DATABASE_NAME:
        raise RuntimeError(f"Refusing to reset non-E2E database: {target.database}")

    admin_url = target.set(drivername="postgresql", database="postgres")
    with psycopg.connect(admin_url.render_as_string(hide_password=False), autocommit=True) as conn:
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = %s",
                (E2E_DATABASE_NAME,),
            )
            cursor.execute(sql.SQL("DROP DATABASE IF EXISTS {}").format(sql.Identifier(E2E_DATABASE_NAME)))
            cursor.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(E2E_DATABASE_NAME)))

    os.environ["DATABASE_URL"] = target.render_as_string(hide_password=False)
    from .config import PROJECT_ROOT

    config = Config(str(PROJECT_ROOT / "backend" / "alembic.ini"))
    config.set_main_option("script_location", str(PROJECT_ROOT / "backend" / "migrations"))
    command.upgrade(config, "head")

    from .db import SessionLocal
    from .seed import seed

    with SessionLocal() as db:
        result = seed(db)
    print({"e2e_database": E2E_DATABASE_NAME, **result})


if __name__ == "__main__":
    main()
