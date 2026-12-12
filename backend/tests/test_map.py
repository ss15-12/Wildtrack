"""Day 9 tests: GET /api/sightings/map. Run with: pytest -v"""
import pytest

from tests.test_sightings import post, valid_form

# Fixture data: 4 demo sightings (tiger x2 Asia, kākāpō Oceania, fox Europe)


def test_map_returns_every_visible_point_without_paging(client):
    data = client.get("/api/sightings/map").get_json()
    assert data["count"] == 4
    point = next(p for p in data["items"] if p["locationName"] == "Test forest A")
    assert point == {
        "id": point["id"], "speciesId": 1, "speciesName": "Test tiger", "iucnStatus": "EN",
        "latitude": 22.0, "longitude": 89.0, "precisionKm": 50, "observedOn": "2025-03-10",
        "locationName": "Test forest A", "animalCount": 2, "source": "demo", "status": "approved",
    }


def test_least_concern_points_report_10_km_precision(client):
    fox = client.get("/api/sightings/map?region=Europe").get_json()["items"][0]
    assert fox["precisionKm"] == 10


@pytest.mark.parametrize("query, expected", [
    ("speciesId=1", 2),
    ("region=Europe", 1),
    ("iucnStatus=cr", 1),      # case-insensitive
    ("source=user", 0),
    ("speciesId=1&region=Oceania", 0),
])
def test_map_filters(client, query, expected):
    assert client.get(f"/api/sightings/map?{query}").get_json()["count"] == expected


@pytest.mark.parametrize("query", ["region=Mars", "source=gbif", "iucnStatus=XX"])
def test_map_rejects_invalid_filters(client, query):
    assert client.get(f"/api/sightings/map?{query}").status_code == 400


def test_map_shows_submissions_only_while_approved(client, admin_headers):
    created = post(client, valid_form()).get_json()
    assert client.get("/api/sightings/map").get_json()["count"] == 4      # pending: hidden

    url = f"/api/admin/sightings/{created['id']}"
    client.patch(url, json={"status": "approved"}, headers=admin_headers)
    assert client.get("/api/sightings/map").get_json()["count"] == 5      # approved: shown

    client.patch(url, json={"status": "rejected"}, headers=admin_headers)
    assert client.get("/api/sightings/map").get_json()["count"] == 4      # rejected later: hidden again