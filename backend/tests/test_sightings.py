"""Day 8 tests: listing, submitting and photo handling for sightings. Run with: pytest -v"""
import io
from datetime import date, timedelta

import pytest
from PIL import Image

# Fixture data (tests/fixtures/demo_sightings_small.csv): 4 demo sightings
#   tiger x2 (Asia), kākāpō (Oceania), fox (Europe). Tiger and kākāpō are threatened.


def valid_form(**overrides):
    """A correct submission; tests change one field at a time."""
    form = {
        "speciesId": "3",                       # Test fox, Least Concern
        "observedOn": "2026-05-04",
        "locationName": "Richmond Park, London",
        "region": "Europe",
        "latitude": "51.4423",
        "longitude": "-0.2765",
        "animalCount": "2",
        "description": "Two foxes crossing the path at dusk.",
    }
    form.update(overrides)
    return form


def make_image(fmt="PNG", size=(40, 30), exif=None) -> io.BytesIO:
    buffer = io.BytesIO()
    Image.new("RGB", size, (30, 120, 60)).save(buffer, fmt, **({"exif": exif} if exif else {}))
    buffer.seek(0)
    return buffer


def post(client, form, image=None, filename="photo.png"):
    data = dict(form)
    if image is not None:
        data["image"] = (image, filename)
    return client.post("/api/sightings", data=data, content_type="multipart/form-data")


# ---------- GET /api/sightings ----------

def test_lists_demo_sightings_newest_first(client):
    data = client.get("/api/sightings").get_json()
    assert data["total"] == 4
    dates = [s["observedOn"] for s in data["items"]]
    assert dates == sorted(dates, reverse=True)
    assert all(s["source"] == "demo" for s in data["items"])


def test_sighting_shape(client):
    item = client.get("/api/sightings?search=island").get_json()["items"][0]
    assert item["speciesName"] == "Test kākāpō"
    assert item["habitat"] == "Temperate forest"    # demo records use the species' habitat
    assert item["imagePath"] is None
    assert set(item) >= {"id", "speciesId", "observedOn", "locationName", "region",
                         "latitude", "longitude", "animalCount", "status", "iucnStatus"}


def test_demo_coordinates_are_generalised(client):
    items = {s["locationName"]: s for s in client.get("/api/sightings").get_json()["items"]}
    # Threatened (tiger, EN): nearest 0.5 degrees
    assert (items["Test forest A"]["latitude"], items["Test forest A"]["longitude"]) == (22.0, 89.0)
    # Least Concern (fox): nearest 0.1 degrees
    assert (items["Test woods"]["latitude"], items["Test woods"]["longitude"]) == (51.5, -0.3)


@pytest.mark.parametrize("query, expected_total", [
    ("search=tiger", 2),          # species name
    ("search=kakapo", 1),         # accents ignored
    ("search=woods", 1),          # location name
    ("speciesId=1", 2),
    ("region=Oceania", 1),
    ("source=user", 0),
    ("region=Asia&search=forest b", 1),
])
def test_filters(client, query, expected_total):
    assert client.get(f"/api/sightings?{query}").get_json()["total"] == expected_total


def test_pagination(client):
    first = client.get("/api/sightings?perPage=3&page=1").get_json()
    second = client.get("/api/sightings?perPage=3&page=2").get_json()
    assert (first["pages"], first["count"], second["count"]) == (2, 3, 1)
    # A page past the end gives the last page instead of an empty list
    assert client.get("/api/sightings?perPage=3&page=9").get_json()["page"] == 2


@pytest.mark.parametrize("query", ["region=Mars", "source=gbif", "perPage=500", "page=0", "search=" + "x" * 101])
def test_invalid_list_queries_return_400(client, query):
    assert client.get(f"/api/sightings?{query}").status_code == 400


def test_get_one_and_404(client):
    first_id = client.get("/api/sightings").get_json()["items"][0]["id"]
    assert client.get(f"/api/sightings/{first_id}").status_code == 200
    assert client.get("/api/sightings/9999").status_code == 404


# ---------- POST /api/sightings ----------

def test_valid_submission_is_saved_as_pending(client):
    response = post(client, valid_form())
    assert response.status_code == 201
    created = response.get_json()
    assert created["source"] == "user"
    assert created["status"] == "pending"
    assert response.headers["Location"] == f"/api/sightings/{created['id']}"
    # Day 12: hidden from the public until an admin approves it
    assert client.get("/api/sightings?source=user").get_json()["total"] == 0
    assert client.get(f"/api/sightings/{created['id']}").status_code == 404
    assert client.get("/api/dashboard").get_json()["summary"]["totalSightings"] == 4


def test_approved_submission_becomes_public(client, admin_headers):
    created = post(client, valid_form()).get_json()
    client.patch(f"/api/admin/sightings/{created['id']}", json={"status": "approved"}, headers=admin_headers)
    assert client.get("/api/sightings?source=user").get_json()["total"] == 1
    assert client.get(f"/api/sightings/{created['id']}").get_json()["status"] == "approved"
    assert client.get("/api/dashboard").get_json()["summary"]["totalSightings"] == 5


def test_submitted_coordinates_are_rounded_before_saving(client):
    fox = post(client, valid_form()).get_json()
    assert (fox["latitude"], fox["longitude"]) == (51.4, -0.3)              # LC: 0.1 degrees
    kakapo = post(client, valid_form(speciesId="2", latitude="-46.84", longitude="167.63")).get_json()
    assert (kakapo["latitude"], kakapo["longitude"]) == (-47.0, 167.5)    # CR: 0.5 degrees


@pytest.mark.parametrize("field, value", [
    ("speciesId", ""), ("speciesId", "999"), ("speciesId", "abc"),
    ("observedOn", ""), ("observedOn", "2026-02-30"), ("observedOn", "1900-01-01"),
    ("observedOn", (date.today() + timedelta(days=2)).isoformat()),
    ("locationName", " "), ("locationName", "x" * 121),
    ("region", "Mars"),
    ("latitude", ""), ("latitude", "91"), ("latitude", "nan"), ("longitude", "-181"),
    ("habitatId", "999"),
    ("animalCount", ""), ("animalCount", "0"), ("animalCount", "2.5"), ("animalCount", "10001"),
    ("description", "x" * 1001),
])
def test_invalid_field_is_reported_by_name(client, field, value):
    response = post(client, valid_form(**{field: value}))
    assert response.status_code == 422
    body = response.get_json()
    assert body["error"] == "Validation failed"
    assert list(body["fields"]) == [field]          # only the broken field is reported
    assert client.get("/api/sightings?source=user").get_json()["total"] == 0


def test_several_errors_are_reported_together(client):
    body = post(client, {}).get_json()
    assert {"speciesId", "observedOn", "locationName", "region", "latitude", "longitude", "animalCount"} <= set(body["fields"])


# ---------- Photos ----------

def test_photo_is_stored_and_served_as_jpeg(client, app):
    created = post(client, valid_form(), make_image("PNG")).get_json()
    assert created["imagePath"].startswith("sightings/images/")
    response = client.get("/api/" + created["imagePath"])
    assert response.status_code == 200
    assert response.mimetype == "image/jpeg"
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert Image.open(io.BytesIO(response.data)).format == "JPEG"


def test_gps_metadata_is_removed_from_photos(client, app):
    exif = Image.Exif()
    exif[0x8825] = {2: (51.0, 26.0, 0.0), 4: (0.0, 16.0, 0.0)}   # GPSInfo: latitude and longitude
    created = post(client, valid_form(), make_image("JPEG", exif=exif), "phone.jpg").get_json()
    stored = client.get("/api/" + created["imagePath"]).data
    assert not Image.open(io.BytesIO(stored)).getexif()        # no EXIF at all, so no GPS


def test_large_photos_are_shrunk(client):
    created = post(client, valid_form(), make_image("PNG", size=(3000, 1000))).get_json()
    stored = Image.open(io.BytesIO(client.get("/api/" + created["imagePath"]).data))
    assert max(stored.size) == 1600


@pytest.mark.parametrize("content, filename", [
    (b"MZ\x90\x00 definitely not a picture", "photo.jpg"),     # an .exe renamed to .jpg
    (b"", "empty.png"),
])
def test_files_that_are_not_images_are_rejected(client, content, filename):
    response = post(client, valid_form(), io.BytesIO(content), filename)
    assert response.status_code == 422
    assert "image" in response.get_json()["fields"]


def test_photo_over_2mb_is_rejected(client):
    response = post(client, valid_form(), io.BytesIO(b"\xff" * (2 * 1024 * 1024 + 10)), "big.jpg")
    assert response.status_code == 422
    assert "2 MB" in response.get_json()["fields"]["image"]


def test_request_over_3mb_gets_413_json(client):
    response = post(client, valid_form(), io.BytesIO(b"\xff" * (3 * 1024 * 1024 + 10)), "huge.jpg")
    assert response.status_code == 413
    assert response.get_json()["error"] == "Too large"


@pytest.mark.parametrize("name", ["../config.py", "..%2Fconfig.py", "notes.txt", "ABC.jpg"])
def test_only_generated_image_names_are_served(client, name):
    assert client.get(f"/api/sightings/images/{name}").status_code == 404


# ---------- Hidden records ----------

def test_rejected_sightings_are_hidden(client, app):
    from app.extensions import db
    from app.models import Sighting

    created = post(client, valid_form()).get_json()
    with app.app_context():
        db.session.get(Sighting, created["id"]).status = "rejected"
        db.session.commit()
    assert client.get(f"/api/sightings/{created['id']}").status_code == 404
    assert client.get("/api/sightings?source=user").get_json()["total"] == 0


# ---------- Dashboard ----------

def test_dashboard_counts_come_from_the_sightings_table(client):
    data = client.get("/api/dashboard").get_json()
    assert data["summary"]["totalSightings"] == 4
    assert data["sightingsByRegion"][0] == {"label": "Asia", "count": 2}
    assert data["topRecordedSpecies"][0] == {"label": "Test tiger", "count": 2}