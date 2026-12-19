import os

import httpx
import pytest
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import sessionmaker

TEST_DATABASE_URL = os.getenv(
    "EL_TEST_DATABASE_URL",
    "postgresql+psycopg://englishlearn:englishlearn@localhost:55433/englishlearn_test",
)
if make_url(TEST_DATABASE_URL).database != "englishlearn_test":
    raise RuntimeError(
        "Integration tests are restricted to the dedicated englishlearn_test database"
    )

os.environ.setdefault("EL_ENVIRONMENT", "development")
os.environ.setdefault("EL_DATABASE_URL", TEST_DATABASE_URL)

from app import models  # noqa: F401
from app.db import Base, get_db
from app.main import app

test_engine = create_engine(TEST_DATABASE_URL, pool_pre_ping=True)
TestSessionLocal = sessionmaker(bind=test_engine, autoflush=False, expire_on_commit=False)


@pytest.fixture(scope="session", autouse=True)
def create_test_schema():
    Base.metadata.drop_all(test_engine)
    Base.metadata.create_all(test_engine)
    yield
    Base.metadata.drop_all(test_engine)


@pytest.fixture(autouse=True)
def clean_test_data(create_test_schema):
    with test_engine.begin() as connection:
        for table in reversed(Base.metadata.sorted_tables):
            connection.execute(table.delete())


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
def db_session():
    db = TestSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture
async def client(db_session):
    def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as test_client:
        yield test_client
    app.dependency_overrides.clear()
