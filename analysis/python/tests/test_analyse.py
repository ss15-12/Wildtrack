"""Tests for analyse.py, using a small fake GBIF download. Run: pytest analysis/python"""
import json
import zipfile

import pandas as pd
import pytest

import analyse

# The real SIMPLE_CSV has ~50 columns; the extra ones here prove usecols ignores them
HEADER = ["gbifID", "datasetKey", "species", "speciesKey", "decimalLatitude", "decimalLongitude",
          "coordinateUncertaintyInMeters", "eventDate", "day", "month", "year", "stateProvince",
          "basisOfRecord", "occurrenceStatus", "license"]

KOALA, PLATYPUS = 2440012, 2433376

ROWS = [
    # id, key, lat, lon, uncertainty, date, month, year, state, basis, status
    (1, KOALA, -35.81, 137.21, 30, "2020-03-05", 3, 2020, "South Australia", "HUMAN_OBSERVATION", "PRESENT"),
    (2, KOALA, -35.81, 137.21, 30, "2020-03-05", 3, 2020, "SA", "HUMAN_OBSERVATION", "PRESENT"),  # duplicate of 1
    (3, KOALA, -27.47, 153.02, "", "2021-07-01", 7, 2021, "QLD", "HUMAN_OBSERVATION", "PRESENT"),
    (4, KOALA, -33.87, 151.21, 50000, "2021-08-01", 8, 2021, "NSW", "HUMAN_OBSERVATION", "PRESENT"),  # imprecise
    (5, KOALA, 0, 0, 10, "2021-08-01", 8, 2021, "", "HUMAN_OBSERVATION", "PRESENT"),          # 0,0
    (6, KOALA, -37.81, 144.96, 10, "2019-01-01", 1, 2019, "Victoria", "LIVING_SPECIMEN", "PRESENT"),  # zoo
    (7, KOALA, -37.81, 144.96, 10, "2010-01-01", 1, 2010, "Victoria", "HUMAN_OBSERVATION", "PRESENT"),  # too old
    (8, PLATYPUS, -41.45, 146.32, 100, "2022-11-11", 11, 2022, "Tasmania", "HUMAN_OBSERVATION", "PRESENT"),
    (9, PLATYPUS, -41.45, 146.32, 100, "2022-12-11", 12, 2022, "tas", "PRESERVED_SPECIMEN", "PRESENT"),
    (10, PLATYPUS, "", 146.32, 100, "2022-12-11", 12, 2022, "Tasmania", "HUMAN_OBSERVATION", "PRESENT"),  # no lat
    (11, PLATYPUS, -41.45, 146.32, 100, "2023-01-11", 1, 2023, "Tasmania", "HUMAN_OBSERVATION", "ABSENT"),
    (12, 999999, -20.0, 140.0, 100, "2023-01-11", 1, 2023, "Queensland", "HUMAN_OBSERVATION", "PRESENT"),  # other species
]


@pytest.fixture
def project(tmp_path):
    """A miniature project: species + conservation CSVs, a fake GBIF zip and its metadata."""
    (tmp_path / "datasets" / "processed").mkdir(parents=True)
    (tmp_path / "datasets" / "raw" / "gbif").mkdir(parents=True)

    pd.DataFrame([
        {"id": 11, "common_name": "Koala", "scientific_name": "Phascolarctos cinereus", "category": "Mammal",
         "iucn_status": "VU", "region": "Oceania", "habitat": "Temperate forest", "diet": "Herbivore", "summary": "x"},
        {"id": 15, "common_name": "Platypus", "scientific_name": "Ornithorhynchus anatinus", "category": "Mammal",
         "iucn_status": "NT", "region": "Oceania", "habitat": "Freshwater", "diet": "Carnivore", "summary": "x"},
        {"id": 2, "common_name": "Vaquita", "scientific_name": "Phocoena sinus", "category": "Mammal",
         "iucn_status": "CR", "region": "North America", "habitat": "Ocean & coast", "diet": "Carnivore", "summary": "x"},
        {"id": 31, "common_name": "Golden poison frog", "scientific_name": "Phyllobates terribilis",
         "category": "Amphibian", "iucn_status": "EN", "region": "South America", "habitat": "Tropical forest",
         "diet": "Carnivore", "summary": "x"},
    ]).to_csv(tmp_path / "datasets" / "processed" / "species.csv", index=False)
    pd.DataFrame([
        {"species_id": 11, "population_trend": "Decreasing", "trend_source": "s", "trend_source_url": "u",
         "threats": "Habitat loss|Climate change", "actions": "a"},
        {"species_id": 2, "population_trend": "Decreasing", "trend_source": "s", "trend_source_url": "u",
         "threats": "Fishing & bycatch", "actions": "a"},
        {"species_id": 31, "population_trend": "Unknown", "trend_source": "s", "trend_source_url": "u",
         "threats": "Habitat loss", "actions": "a"},
    ]).to_csv(tmp_path / "datasets" / "processed" / "conservation.csv", index=False)

    write_zip(tmp_path, ROWS)

    metadata = {
        "downloadKey": "0001-26", "doi": "10.15468/dl.test", "doiUrl": "https://doi.org/10.15468/dl.test",
        "citation": "GBIF.org (2026-12-10) GBIF Occurrence Download https://doi.org/10.15468/dl.test",
        "createdAt": "2026-12-10", "license": "CC_BY_NC_4_0", "country": "AU", "yearFrom": 2016, "yearTo": 2025,
        "species": [
            {"speciesId": 11, "commonName": "Koala", "scientificName": "Phascolarctos cinereus", "gbifTaxonKey": KOALA},
            {"speciesId": 15, "commonName": "Platypus", "scientificName": "Ornithorhynchus anatinus",
             "gbifTaxonKey": PLATYPUS},
        ],
        "zipFile": "datasets/raw/gbif/0001-26.zip",
    }
    (tmp_path / "datasets" / "processed" / "gbif_download.json").write_text(json.dumps(metadata), encoding="utf-8")
    return tmp_path


def write_zip(project, rows, quoted=False, line_end="\n"):
    """Write a fake GBIF download. quoted=True wraps every value in quote marks."""
    def cell(v):
        return f'"{v}"' if quoted and v != "" else str(v)

    lines = ["\t".join(HEADER)]
    for r in rows:
        gid, key, lat, lon, unc, date, month, year, state, basis, status = r
        lines.append("\t".join(cell(v) for v in
                               [gid, "ds", "sp", key, lat, lon, unc, date, "", month, year, state, basis, status, "CC_BY"]))
    with zipfile.ZipFile(project / "datasets" / "raw" / "gbif" / "0001-26.zip", "w") as z:
        z.writestr("0001-26.csv", line_end.join(lines) + line_end)


def run(project):
    p = project
    return analyse.run(
        species_csv=p / "datasets/processed/species.csv",
        conservation_csv=p / "datasets/processed/conservation.csv",
        metadata_json=p / "datasets/processed/gbif_download.json",
        output_dir=p / "analysis/outputs",
        clean_csv=p / "datasets/processed/gbif_occurrences_clean.csv",
    )


# ---------- Part 1: species dataset ----------

def test_status_by_category(project):
    species = run(project)["species"]
    mammals = next(r for r in species["statusByCategory"] if r["category"] == "Mammal")
    assert (mammals["CR"], mammals["VU"], mammals["NT"], mammals["total"], mammals["threatened"]) == (1, 1, 1, 3, 2)
    assert mammals["threatenedShare"] == pytest.approx(0.667)
    birds = next(r for r in species["statusByCategory"] if r["category"] == "Bird")
    assert birds["total"] == 0                       # empty groups still appear, with zeros


def test_trends_and_threats(project):
    species = run(project)["species"]
    assert species["trendCounts"] == [
        {"trend": "Decreasing", "count": 2}, {"trend": "Stable", "count": 0},
        {"trend": "Increasing", "count": 0}, {"trend": "Unknown", "count": 1},
    ]
    assert species["threatCounts"][0] == {"threat": "Habitat loss", "count": 2}   # split on "|" and counted


# ---------- Part 2: GBIF cleaning ----------

def test_each_cleaning_step_removes_the_right_rows(project):
    steps = {s["step"]: s["removed"] for s in run(project)["gbif"]["cleaning"]}
    assert steps == {
        "Downloaded": 0, "Absence records": 1, "Missing coordinates or year": 1, "Impossible coordinates": 1,
        "Imprecise locations": 1, "Outside the year range": 1, "Fossils and captive animals": 1,
        "Other species": 1, "Duplicates": 1,
    }


def test_clean_file_is_generalised(project):
    run(project)
    clean = pd.read_csv(project / "datasets/processed/gbif_occurrences_clean.csv")
    assert len(clean) == 4
    koala = clean[clean["species_id"] == 11].sort_values("year").iloc[0]
    assert (koala["latitude"], koala["longitude"]) == (-36.0, 137.0)      # VU: nearest 0.5 degrees
    platypus = clean[clean["species_id"] == 15].iloc[0]
    assert (platypus["latitude"], platypus["longitude"]) == (-41.4, 146.3)  # NT: nearest 0.1 degrees
    assert set(clean.columns) == {"species_id", "common_name", "iucn_status", "year", "month", "state",
                                  "basis_of_record", "latitude", "longitude"}


def test_state_names_are_normalised(project):
    by_state = run(project)["gbif"]["byState"]
    assert set(by_state["states"]) == {"South Australia", "Queensland", "Tasmania"}   # "tas" -> Tasmania


def test_summaries(project):
    gbif = run(project)["gbif"]
    assert (gbif["rawRecords"], gbif["cleanRecords"]) == (12, 4)
    assert gbif["byYear"]["years"] == list(range(2016, 2026))
    koala_years = next(s for s in gbif["byYear"]["series"] if s["commonName"] == "Koala")["counts"]
    assert koala_years[2020 - 2016] == 1 and koala_years[2021 - 2016] == 1
    assert gbif["basisOfRecord"][0] == {"basis": "HUMAN_OBSERVATION", "count": 3}
    assert gbif["download"]["doi"] == "10.15468/dl.test"
    assert gbif["insights"]                         # plain-language findings were produced


def test_outputs_are_written(project):
    run(project)
    saved = json.loads((project / "analysis/outputs/analytics.json").read_text(encoding="utf-8"))
    assert saved["gbif"]["cleanRecords"] == 4
    report = (project / "analysis/outputs/cleaning_report.md").read_text(encoding="utf-8")
    assert "| Duplicates |" in report and "10.15468/dl.test" in report


def test_species_analysis_still_runs_without_a_gbif_download(project):
    (project / "datasets/processed/gbif_download.json").unlink()
    result = run(project)
    assert result["gbif"] is None
    assert result["species"]["total"] == 4


def test_quoted_values_and_windows_line_endings_are_tidied(project):
    """Real files can have quote marks, odd case and \\r\\n endings; the results must not change."""
    rows = [r[:9] + (r[9].lower(), " " + r[10].lower() + " ") for r in ROWS]
    write_zip(project, rows, quoted=True, line_end="\r\n")
    gbif = run(project)["gbif"]
    assert (gbif["rawRecords"], gbif["cleanRecords"]) == (12, 4)
    assert {s["step"]: s["removed"] for s in gbif["cleaning"]}["Absence records"] == 1


def test_a_step_that_removes_everything_stops_the_analysis(project):
    rows = [r[:10] + ("ABSENT",) for r in ROWS]
    write_zip(project, rows)
    with pytest.raises(analyse.CleaningError, match="Absence records.*ABSENT"):
        run(project)
    assert not (project / "analysis/outputs/analytics.json").exists()    # nothing half-written