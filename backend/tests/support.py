import os

import psycopg
from sqlalchemy.engine import make_url

ADMIN_URL = os.environ.get(
    "TEST_DATABASE_URL",
    "postgresql+psycopg://englishlearn:englishlearn@127.0.0.1:55433/englishlearn_test",
)
TEST_DB = "lingualab_el_test"
_admin = make_url(ADMIN_URL)


def url_for(dbname: str) -> str:
    return _admin.set(database=dbname).render_as_string(hide_password=False)


def connect(dbname: str, autocommit: bool = True):
    return psycopg.connect(
        host=_admin.host or "127.0.0.1",
        port=_admin.port or 5432,
        user=_admin.username,
        password=_admin.password,
        dbname=dbname,
        autocommit=autocommit,
    )


def create_database(name: str) -> None:
    with connect("postgres") as conn, conn.cursor() as cur:
        cur.execute(
            "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = %s",
            (name,),
        )
        cur.execute(f'DROP DATABASE IF EXISTS "{name}"')
        cur.execute(f'CREATE DATABASE "{name}"')


def drop_database(name: str) -> None:
    with connect("postgres") as conn, conn.cursor() as cur:
        cur.execute(
            "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = %s",
            (name,),
        )
        cur.execute(f'DROP DATABASE IF EXISTS "{name}"')


def table_names(dbname: str) -> set[str]:
    with connect(dbname) as conn, conn.cursor() as cur:
        cur.execute(
            "SELECT table_name FROM information_schema.tables "
            "WHERE table_schema = 'public'"
        )
        return {row[0] for row in cur.fetchall()}
