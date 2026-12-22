import os
import tempfile

# Test settings must be set before the app settings are loaded.
os.environ["APP_ENV"] = "test"
os.environ["DATABASE_URL"] = os.environ.get(
    "TEST_DATABASE_URL",
    "postgresql+psycopg://pharmacy:pharmacy@localhost:5432/pharmacy_test",
)
os.environ["STORAGE_DIR"] = tempfile.mkdtemp(prefix="pharmacy-test-storage-")
os.environ["JWT_SECRET"] = "test-secret-0123456789abcdef0123456789abcdef"

from collections.abc import Generator  # noqa: E402

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402

import app.models  # noqa: E402,F401  (imports all models for create_all)
from app.core.config import get_settings  # noqa: E402
from app.db.base import Base  # noqa: E402
from app.db.session import get_engine  # noqa: E402
from app.main import app  # noqa: E402

get_settings.cache_clear()


@pytest.fixture(scope="session", autouse=True)
def _database() -> Generator[None, None, None]:
    engine = get_engine()
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield
    Base.metadata.drop_all(engine)


@pytest.fixture(autouse=True)
def _clean_tables(_database: None) -> Generator[None, None, None]:
    yield
    engine = get_engine()
    table_names = ", ".join(t.name for t in Base.metadata.sorted_tables)
    if table_names:
        with engine.begin() as connection:
            connection.execute(
                text(f"TRUNCATE TABLE {table_names} RESTART IDENTITY CASCADE")
            )


@pytest.fixture
def client() -> Generator[TestClient, None, None]:
    with TestClient(app) as test_client:
        yield test_client
