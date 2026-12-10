"""Tests for gbif_download.py. No network: GBIF's answers are faked. Run: pytest analysis/python"""
import json

import pytest

import gbif_download as gd


def test_parse_match_reads_both_api_versions():
    v1 = {"usageKey": 111, "speciesKey": 222, "matchType": "EXACT", "rank": "SPECIES"}
    v2 = {"usage": {"key": 333, "rank": "SPECIES"}, "diagnostics": {"matchType": "EXACT"}}
    assert gd.parse_match(v1) == (222, "EXACT", "SPECIES")     # speciesKey wins: it follows synonyms
    assert gd.parse_match(v2) == (333, "EXACT", "SPECIES")


def test_match_refuses_fuzzy_matches(monkeypatch):
    monkeypatch.setattr(gd, "api_get_json", lambda url: {"usageKey": 5, "matchType": "FUZZY", "rank": "SPECIES"})
    with pytest.raises(gd.GbifError, match="exactly"):
        gd.match_taxon_key("Phascolarctos cinerus")


def test_request_body_filters_on_gbifs_side():
    body = gd.build_request_body([2440012, 2433376], "AU", 2016, 2025, email="me@example.org")
    assert body["format"] == "SIMPLE_CSV"
    assert body["notificationAddresses"] == ["me@example.org"]
    filters = {p["key"]: p for p in body["predicate"]["predicates"]}
    assert filters["TAXON_KEY"]["values"] == ["2440012", "2433376"]
    assert filters["COUNTRY"]["value"] == "AU"
    assert filters["HAS_GEOSPATIAL_ISSUE"]["value"] == "false"
    assert filters["YEAR"]["value"] in ("2016", "2025")


def test_request_body_without_email_sends_no_notification():
    body = gd.build_request_body([1], "AU", 2016, 2025)
    assert body["sendNotification"] is False
    assert "notificationAddresses" not in body


def test_wait_polls_until_succeeded(monkeypatch):
    answers = iter([{"status": "PREPARING"}, {"status": "RUNNING"}, {"status": "SUCCEEDED", "key": "k"}])
    monkeypatch.setattr(gd, "api_get_json", lambda url: next(answers))
    naps = []
    info = gd.wait_until_ready("k", poll_seconds=7, sleep=naps.append)
    assert info["status"] == "SUCCEEDED"
    assert naps == [7, 7]


def test_wait_stops_on_failure(monkeypatch):
    monkeypatch.setattr(gd, "api_get_json", lambda url: {"status": "KILLED"})
    with pytest.raises(gd.GbifError, match="KILLED"):
        gd.wait_until_ready("k", sleep=lambda s: None)


def test_metadata_holds_the_doi_citation(tmp_path, monkeypatch):
    monkeypatch.setattr(gd, "METADATA_JSON", tmp_path / "gbif_download.json")
    info = {"key": "0001-26", "doi": "10.15468/dl.abc123", "created": "2026-12-10T01:02:03.000+00:00",
            "totalRecords": 42, "license": "http://creativecommons.org/licenses/by-nc/4.0/legalcode"}
    species = [{"id": "11", "common_name": "Koala", "scientific_name": "Phascolarctos cinereus"}]
    gd.write_metadata(info, species, [2440012], "AU", (2016, 2025))

    saved = json.loads((tmp_path / "gbif_download.json").read_text(encoding="utf-8"))
    assert saved["citation"] == "GBIF.org (2026-12-10) GBIF Occurrence Download https://doi.org/10.15468/dl.abc123"
    assert saved["doiUrl"] == "https://doi.org/10.15468/dl.abc123"
    assert saved["species"] == [{"speciesId": 11, "commonName": "Koala",
                                 "scientificName": "Phascolarctos cinereus", "gbifTaxonKey": 2440012}]
    assert saved["zipFile"] == "datasets/raw/gbif/0001-26.zip"


def test_missing_credentials_give_a_clear_message(monkeypatch, capsys):
    monkeypatch.delenv("GBIF_USER", raising=False)
    monkeypatch.delenv("GBIF_PWD", raising=False)
    monkeypatch.setattr(gd, "match_taxon_key", lambda name: 1)
    assert gd.main([]) == 1
    assert "Set GBIF_USER and GBIF_PWD" in capsys.readouterr().err