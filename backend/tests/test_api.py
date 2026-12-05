"""API tests. Run from backend/ with:  pytest -v"""


# ---------- Health and errors ----------

def test_health_returns_ok(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.get_json()["status"] == "ok"


def test_unknown_route_returns_json_404(client):
    response = client.get("/api/does-not-exist")
    assert response.status_code == 404
    assert response.is_json
    assert response.get_json()["error"] == "Not found"


# ---------- GET /api/species ----------

def test_list_species_returns_all_rows(client):
    data = client.get("/api/species").get_json()
    assert data["count"] == 4
    assert len(data["items"]) == 4


def test_species_json_uses_camel_case_and_types(client):
    first = client.get("/api/species").get_json()["items"][0]
    assert first["commonName"] == "Test tiger"
    assert first["id"] == 1                      # an int, not the string "1"
    assert first["summary"] == "A test row, with a comma."
    assert "common_name" not in first            # snake_case must not leak into the API


def test_search_matches_common_and_scientific_names(client):
    by_common = client.get("/api/species?search=FROG").get_json()      # case-insensitive
    by_scientific = client.get("/api/species?search=vulpes").get_json()
    assert [s["commonName"] for s in by_common["items"]] == ["Test frog"]
    assert [s["commonName"] for s in by_scientific["items"]] == ["Test fox"]


def test_search_ignores_accents(client):
    data = client.get("/api/species?search=kakapo").get_json()
    assert [s["commonName"] for s in data["items"]] == ["Test kākāpō"]


def test_filters_combine(client):
    data = client.get("/api/species?category=Mammal&habitat=temperate forest").get_json()
    assert [s["commonName"] for s in data["items"]] == ["Test fox"]


def test_status_filter_and_validation(client):
    endangered = client.get("/api/species?status=en").get_json()
    assert endangered["count"] == 2

    bad = client.get("/api/species?status=XX")
    assert bad.status_code == 400
    assert "Unknown status" in bad.get_json()["message"]


def test_unknown_category_is_rejected(client):
    assert client.get("/api/species?category=Dragon").status_code == 400


def test_image_url_slug_removes_accents(client):
    kakapo = client.get("/api/species/2").get_json()
    assert kakapo["imageUrl"] == "images/species/test-kakapo.jpg"


# ---------- GET /api/species/<id> ----------

def test_get_one_species(client):
    response = client.get("/api/species/3")
    assert response.status_code == 200
    assert response.get_json()["scientificName"] == "Vulpes vulpes"


def test_missing_species_returns_404(client):
    response = client.get("/api/species/999")
    assert response.status_code == 404
    assert "999" in response.get_json()["message"]


def test_non_numeric_id_returns_404(client):
    assert client.get("/api/species/abc").status_code == 404


# ---------- GET /api/dashboard ----------

def test_dashboard_summary_is_calculated_from_data(client):
    summary = client.get("/api/dashboard").get_json()["summary"]
    assert summary["totalSpecies"] == 4
    assert summary["threatenedSpecies"] == 3     # EN, CR, EN
    assert summary["totalHabitats"] == 2         # Tropical forest, Temperate forest


def test_dashboard_status_counts_are_in_risk_order(client):
    counts = client.get("/api/dashboard").get_json()["statusCounts"]
    assert counts == [
        {"status": "CR", "count": 1},
        {"status": "EN", "count": 2},
        {"status": "LC", "count": 1},
    ]


def test_dashboard_flags_demo_sightings(client):
    data = client.get("/api/dashboard").get_json()
    assert data["sightingsAreDemo"] is True
    assert data["summary"]["isDemo"] is True


def test_cors_allows_angular_dev_server(client):
    response = client.get("/api/species", headers={"Origin": "http://localhost:4200"})
    assert response.headers.get("Access-Control-Allow-Origin") == "http://localhost:4200"


def test_cors_blocks_unknown_origin(client):
    response = client.get("/api/species", headers={"Origin": "https://evil.example"})
    assert "Access-Control-Allow-Origin" not in response.headers


# ---------- GET /api/habitats (Day 5) ----------

def test_habitats_list_with_species_counts(client):
    data = client.get("/api/habitats").get_json()
    assert data["count"] == 2
    assert data["items"] == [
        {"id": data["items"][0]["id"], "name": "Temperate forest", "speciesCount": 2},
        {"id": data["items"][1]["id"], "name": "Tropical forest", "speciesCount": 2},
    ]


def test_search_treats_wildcards_literally(client):
    # In SQL LIKE, % means "anything". Unescaped, this search would match every row.
    assert client.get("/api/species?search=%25").get_json()["count"] == 0