"""Day 7 tests: the endangered tracker API and conservation profiles. Run with: pytest -v"""
import pytest
from sqlalchemy.exc import IntegrityError

from app import create_app
from app.extensions import db
from app.models import ConservationProfile, Species
from tests.conftest import TestConfig

# Fixture data: tiger (EN, Stable), kākāpō (CR, Increasing), frog (EN, Unknown), fox (LC, no profile)


# ---------- GET /api/endangered ----------

def test_lists_only_threatened_species_most_at_risk_first(client):
    data = client.get("/api/endangered").get_json()
    assert data["count"] == 3
    # CR before EN, then alphabetical inside a category; the Least Concern fox is absent
    assert [s["commonName"] for s in data["items"]] == ["Test kākāpō", "Test frog", "Test tiger"]


def test_each_item_carries_its_conservation_profile(client):
    kakapo = client.get("/api/endangered").get_json()["items"][0]
    assert kakapo["conservation"] == {
        "populationTrend": "Increasing",
        "trendSource": "Test source B",
        "trendSourceUrl": "https://example.org/kakapo",
        "threats": ["Invasive species & disease"],
        "actions": ["Keep islands predator-free"],
    }


def test_status_counts_and_threat_options(client):
    data = client.get("/api/endangered?status=CR").get_json()
    # The tiles always show the full picture, even while a filter is applied
    assert data["statusCounts"] == [
        {"status": "CR", "count": 1}, {"status": "EN", "count": 2}, {"status": "VU", "count": 0},
    ]
    # Most common threat first
    assert data["threats"][0] == {"threat": "Habitat loss", "count": 2}


@pytest.mark.parametrize("query, expected", [
    ("status=en", ["Test frog", "Test tiger"]),         # case-insensitive
    ("category=Bird", ["Test kākāpō"]),
    ("trend=stable", ["Test tiger"]),
    ("threat=Habitat loss", ["Test frog", "Test tiger"]),
    ("threat=habitat", []),                               # whole threats only, not substrings
    ("status=EN&trend=Unknown", ["Test frog"]),           # filters combine
])
def test_filters(client, query, expected):
    items = client.get(f"/api/endangered?{query}").get_json()["items"]
    assert [s["commonName"] for s in items] == expected


@pytest.mark.parametrize("query", ["status=LC", "category=Plant", "trend=Rising", "threat=" + "x" * 61])
def test_invalid_filters_return_400(client, query):
    response = client.get(f"/api/endangered?{query}")
    assert response.status_code == 400
    assert response.get_json()["error"] == "Bad request"


# ---------- Species detail includes the profile ----------

def test_species_detail_includes_conservation(client):
    tiger = client.get("/api/species/1").get_json()
    assert tiger["conservation"]["populationTrend"] == "Stable"
    fox = client.get("/api/species/3").get_json()
    assert fox["conservation"] is None


def test_species_list_shape_is_unchanged(client):
    # The explorer list doesn't need profiles, so its JSON stays exactly as before
    first = client.get("/api/species").get_json()["items"][0]
    assert "conservation" not in first


# ---------- Database rules ----------

def test_invalid_trend_is_rejected_by_the_database(app):
    with app.app_context():
        db.session.add(ConservationProfile(
            species_id=3, population_trend="Rising", trend_source="x",
            trend_source_url="x", threats_text="", actions_text="",
        ))
        with pytest.raises(IntegrityError):
            db.session.commit()


def test_existing_database_gets_profiles_added(tmp_path):
    """A Day 6 database (species, no profiles) is filled in at startup without a reset."""
    class FileConfig(TestConfig):
        SQLALCHEMY_DATABASE_URI = f"sqlite:///{tmp_path / 'day6.db'}"

    class Day6Config(FileConfig):
        CONSERVATION_CSV = tmp_path / "missing.csv"   # pretend the file didn't exist yet

    app = create_app(Day6Config)
    with app.app_context():
        assert db.session.query(ConservationProfile).count() == 0
        db.session.remove()

    app = create_app(FileConfig)                       # restart with the Day 7 file present
    with app.app_context():
        assert db.session.query(Species).count() == 4  # species untouched
        assert db.session.query(ConservationProfile).count() == 3
        db.session.remove()