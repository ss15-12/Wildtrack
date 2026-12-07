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
    # "sqlite://" with no file name = a database that lives only in memory
    SQLALCHEMY_DATABASE_URI = "sqlite://"


@pytest.fixture
def app():
    """A fresh app with a freshly seeded database for every single test."""
    app = create_app(TestConfig)   # create_app creates the tables and seeds the fixture CSV
    yield app                      # the test runs here
    with app.app_context():        # clean-up after the test
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    """A fake browser that sends requests straight to the app, without a running server."""
    return app.test_client()