import pytest
import os
os.environ["JWT_SECRET_KEY"] = "test_secret"
os.environ["DATABASE_URL"] = "sqlite:///:memory:"
os.environ["JWT_ALGORITHM"] = "HS256"
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from database.base import Base

import pkgutil
import importlib
import models

# Dynamically import all modules in the models package to register them with Base.metadata
for _, module_name, _ in pkgutil.iter_modules(models.__path__):
    importlib.import_module(f"models.{module_name}")

# Use an in-memory SQLite database for testing
SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False}, poolclass=StaticPool
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

@pytest.fixture(scope="function")
def db_session():
    """
    Creates a fresh database on each test case.
    """
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture(autouse=True)
def _reset_rate_limits():
    from middleware.rate_limit import auth_limiter, limiter
    limiter.reset()
    auth_limiter.reset()


@pytest.fixture
def client(db_session):
    """API client whose requests use the in-memory test database."""
    from fastapi.testclient import TestClient

    from app import app
    from database.dependencies import get_db

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def owners(db_session):
    """Two founders, each with one startup, for service level isolation tests."""
    from models.startup import Startup
    from models.users import User

    alice = User(name="Alice", email="alice@example.com", password="x", role="founder")
    bob = User(name="Bob", email="bob@example.com", password="x", role="founder")
    db_session.add_all([alice, bob])
    db_session.commit()
    first = Startup(name="Alpha", owner_id=alice.id)
    second = Startup(name="Beta", owner_id=bob.id)
    db_session.add_all([first, second])
    db_session.commit()
    return {"alice": alice, "bob": bob, "alpha": first, "beta": second}

