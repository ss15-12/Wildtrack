"""Shared pytest fixtures. pytest loads this file automatically."""
from pathlib import Path

import pytest

from app import create_app
from config import Config


class TestConfig(Config):
    """Same as Config, but pointed at a small, fixed test dataset."""
    TESTING = True
    DEBUG = False
    SPECIES_CSV = Path(__file__).parent / "fixtures" / "species_small.csv"


@pytest.fixture
def client():
    """A fake browser that sends requests straight to the app, without a running server."""
    app = create_app(TestConfig)
    return app.test_client()