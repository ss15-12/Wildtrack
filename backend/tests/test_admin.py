"""Day 12 tests: the admin moderation API. Run with: pytest -v"""
import pytest

from tests.test_sightings import post, valid_form

# Fixture data: 4 approved demo sightings. Each test may add pending user submissions.


@pytest.mark.parametrize("method, url", [
    ("get", "/api/admin/sightings"),
    ("patch", "/api/admin/sightings/1"),
    ("get", "/api/admin/sightings/1/reviews"),
])
def test_every_admin_route_needs_a_token(client, method, url):
    response = getattr(client, method)(url, json={"status": "approved"})
    assert response.status_code == 401
    assert response.headers["WWW-Authenticate"] == "Bearer"


def test_cors_preflight_is_allowed_without_a_token(client):
    """Browsers ask permission (OPTIONS) before a cross-site PATCH; that request carries no token."""
    response = client.options("/api/admin/sightings/1", headers={
        "Origin": "http://localhost:4200", "Access-Control-Request-Method": "PATCH",
        "Access-Control-Request-Headers": "authorization, content-type",
    })
    assert response.status_code == 200
    assert "PATCH" in response.headers["Access-Control-Allow-Methods"]


def test_pending_queue_lists_submissions_oldest_first(client, admin_headers):
    first = post(client, valid_form(locationName="First place")).get_json()
    second = post(client, valid_form(locationName="Second place")).get_json()
    data = client.get("/api/admin/sightings", headers=admin_headers).get_json()
    assert data["status"] == "pending"
    assert [s["id"] for s in data["items"]] == [first["id"], second["id"]]
    assert data["counts"] == {"pending": 2, "approved": 4, "rejected": 0}
    assert data["items"][0]["lastReview"] is None


def test_lists_other_statuses(client, admin_headers):
    data = client.get("/api/admin/sightings?status=approved&source=demo", headers=admin_headers).get_json()
    assert data["total"] == 4


@pytest.mark.parametrize("query", ["status=deleted", "source=gbif", "page=0", "perPage=51"])
def test_bad_list_parameters(client, admin_headers, query):
    assert client.get(f"/api/admin/sightings?{query}", headers=admin_headers).status_code == 400


def test_approving_records_who_and_when(client, admin_headers):
    created = post(client, valid_form()).get_json()
    response = client.patch(f"/api/admin/sightings/{created['id']}",
                            json={"status": "approved", "note": "  Photo matches the species.  "}, headers=admin_headers)
    assert response.status_code == 200
    body = response.get_json()
    assert body["status"] == "approved"
    assert body["lastReview"]["decision"] == "approved"
    assert body["lastReview"]["reviewedBy"] == "ranger"
    assert body["lastReview"]["note"] == "Photo matches the species."          # trimmed


def test_review_history_keeps_every_decision(client, admin_headers):
    created = post(client, valid_form()).get_json()
    url = f"/api/admin/sightings/{created['id']}"
    client.patch(url, json={"status": "approved"}, headers=admin_headers)
    client.patch(url, json={"status": "rejected", "note": "Duplicate report"}, headers=admin_headers)

    history = client.get(f"{url}/reviews", headers=admin_headers).get_json()
    assert [r["decision"] for r in history["items"]] == ["rejected", "approved"]    # newest first
    rejected = client.get("/api/admin/sightings?status=rejected", headers=admin_headers).get_json()
    assert rejected["items"][0]["lastReview"]["note"] == "Duplicate report"


@pytest.mark.parametrize("body", [{}, {"status": "pending"}, {"status": "deleted"}, {"status": "approved", "note": "x" * 501}])
def test_bad_review_requests(client, admin_headers, body):
    created = post(client, valid_form()).get_json()
    response = client.patch(f"/api/admin/sightings/{created['id']}", json=body, headers=admin_headers)
    assert response.status_code == 400
    assert client.get("/api/admin/sightings", headers=admin_headers).get_json()["counts"]["pending"] == 1


def test_reviewing_a_missing_sighting(client, admin_headers):
    assert client.patch("/api/admin/sightings/999", json={"status": "approved"}, headers=admin_headers).status_code == 404
    assert client.get("/api/admin/sightings/999/reviews", headers=admin_headers).status_code == 404


def test_rejected_sightings_disappear_from_public_views(client, admin_headers):
    client.patch("/api/admin/sightings/1", json={"status": "rejected"}, headers=admin_headers)
    assert client.get("/api/sightings").get_json()["total"] == 3
    assert client.get("/api/sightings/1").status_code == 404
    assert client.get("/api/sightings/map").get_json()["count"] == 3