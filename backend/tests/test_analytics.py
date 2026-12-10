"""Day 10 tests: GET /api/analytics serves the file written by analysis/python/analyse.py."""
import json

import pytest

from app import create_app
from tests.conftest import TestConfig


@pytest.fixture
def analytics_client(tmp_path):
    def make(content=None):
        class AnalyticsConfig(TestConfig):
            ANALYTICS_JSON = tmp_path / "analytics.json"

        if content is not None:
            (tmp_path / "analytics.json").write_text(json.dumps(content), encoding="utf-8")
        return create_app(AnalyticsConfig).test_client()

    return make


def test_serves_the_analysis_file(analytics_client):
    content = {"generatedAt": "2026-12-10T00:00:00+00:00", "species": {"total": 40}, "gbif": None}
    response = analytics_client(content).get("/api/analytics")
    assert response.status_code == 200
    assert response.get_json() == content


def test_explains_how_to_generate_a_missing_file(analytics_client):
    response = analytics_client().get("/api/analytics")
    assert response.status_code == 404
    assert "analyse.py" in response.get_json()["message"]