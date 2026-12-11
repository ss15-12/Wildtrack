"""Tests for GET /api/analytics (Day 10) and the R statistics and figures added on Day 11."""
import json

import pytest

from app import create_app
from tests.conftest import TestConfig

# The smallest valid PNG header: enough for Flask to serve it as an image
PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"\x00" * 16


@pytest.fixture
def analytics_client(tmp_path):
    """Builds a client whose analysis files live in a temporary folder."""
    def make(content=None, statistics=None, figures=()):
        class AnalyticsConfig(TestConfig):
            ANALYTICS_JSON = tmp_path / "analytics.json"
            R_RESULTS_JSON = tmp_path / "r_results.json"
            ANALYTICS_FIGURES = tmp_path / "figures"

        if content is not None:
            (tmp_path / "analytics.json").write_text(json.dumps(content), encoding="utf-8")
        if statistics is not None:
            (tmp_path / "r_results.json").write_text(json.dumps(statistics), encoding="utf-8")
        (tmp_path / "figures").mkdir(exist_ok=True)
        for name in figures:
            (tmp_path / "figures" / name).write_bytes(PNG_BYTES)
        return create_app(AnalyticsConfig).test_client()

    return make


CONTENT = {"generatedAt": "2026-12-10T00:00:00+00:00", "species": {"total": 40}, "gbif": None}


def test_serves_the_analysis_file(analytics_client):
    response = analytics_client(CONTENT).get("/api/analytics")
    assert response.status_code == 200
    assert response.get_json() == {**CONTENT, "statistics": None}   # no R results yet


def test_explains_how_to_generate_a_missing_file(analytics_client):
    response = analytics_client().get("/api/analytics")
    assert response.status_code == 404
    assert "analyse.py" in response.get_json()["message"]


def test_includes_the_r_statistics_when_they_exist(analytics_client):
    statistics = {"rVersion": "4.5.2", "trends": [{"commonName": "Koala", "verdict": "Recorded more often"}]}
    body = analytics_client(CONTENT, statistics).get("/api/analytics").get_json()
    assert body["statistics"] == statistics
    assert body["species"] == {"total": 40}                     # the Python results are untouched


def test_serves_a_figure(analytics_client):
    response = analytics_client(CONTENT, figures=["trends.png"]).get("/api/analytics/figures/trends.png")
    assert response.status_code == 200
    assert response.mimetype == "image/png"
    assert response.data == PNG_BYTES


@pytest.mark.parametrize("name", ["missing.png", "config.py", "..%2Fconfig.py", "Trends.PNG", "trends.png.exe"])
def test_refuses_unknown_or_unsafe_figure_names(analytics_client, name):
    response = analytics_client(CONTENT, figures=["trends.png"]).get(f"/api/analytics/figures/{name}")
    assert response.status_code == 404