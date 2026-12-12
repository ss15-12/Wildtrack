"""Shared pytest fixtures. pytest loads this file automatically."""
from pathlib import Path

import pytest

from app import create_app
from app.extensions import db
from config import Config


class TestConfig(Config):
    """Same as Config, but with a throwaway in-memory database and a small fixed dataset."""
    TESTING = True
    DEBUG = False
    SPECIES_CSV = Path(__file__).parent / "fixtures" / "species_small.csv"
    CONSERVATION_CSV = Path(__file__).parent / "fixtures" / "conservation_small.csv"
    DEMO_SIGHTINGS_CSV = Path(__file__).parent / "fixtures" / "demo_sightings_small.csv"
    # "sqlite://" with no file name = a database that lives only in memory
    SQLALCHEMY_DATABASE_URI = "sqlite://"


@pytest.fixture
def app(tmp_path):
    """A fresh app with a freshly seeded database for every single test."""

    class PerTestConfig(TestConfig):
        UPLOAD_FOLDER = tmp_path / "uploads"   # each test gets its own empty uploads folder

    app = create_app(PerTestConfig)  # create_app creates the tables and seeds the fixture CSVs
    yield app                      # the test runs here
    with app.app_context():        # clean-up after the test
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    """A fake browser that sends requests straight to the app, without a running server."""
    return app.test_client()


# ---------- Admin (Day 12) ----------

ADMIN_USERNAME = "ranger"
ADMIN_PASSWORD = "Correct-Horse-42"


@pytest.fixture
def admin_user(app):
    """An admin account in the test database."""
    from app.services.auth_service import create_or_reset_admin

    with app.app_context():
        create_or_reset_admin(ADMIN_USERNAME, ADMIN_PASSWORD)
    return ADMIN_USERNAME


@pytest.fixture
def admin_headers(client, admin_user):
    """Request headers of a signed-in admin: {"Authorization": "Bearer <token>"}."""
    token = client.post("/api/auth/login", json={"username": ADMIN_USERNAME, "password": ADMIN_PASSWORD}).get_json()["token"]
    return {"Authorization": f"Bearer {token}"}