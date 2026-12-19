import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

BACKEND = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND))
sys.path.insert(0, str(Path(__file__).resolve().parent))

from support import TEST_DB, create_database, drop_database, url_for  # noqa: E402

os.environ["DATABASE_URL"] = url_for(TEST_DB)


@pytest.fixture(scope="session", autouse=True)
def prepared_database():
    from alembic import command
    from alembic.config import Config

    create_database(TEST_DB)
    config = Config(str(BACKEND / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND / "migrations"))
    command.upgrade(config, "head")

    from app.db import SessionLocal
    from app.seed import seed

    with SessionLocal() as db:
        seed(db, reset=True)
    yield
    drop_database(TEST_DB)


@pytest.fixture(scope="session")
def engine(prepared_database):
    from app.db import engine as app_engine

    return app_engine


@pytest.fixture()
def db_session(engine):
    connection = engine.connect()
    transaction = connection.begin()
    session = Session(bind=connection, join_transaction_mode="create_savepoint")
    try:
        yield session
    finally:
        session.close()
        transaction.rollback()
        connection.close()


@pytest.fixture()
def client(db_session):
    from app.db import get_db
    from app.main import app

    app.dependency_overrides[get_db] = lambda: db_session
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
