"""
Species data access and calculations.

Routes call these functions and never touch the data source directly.
Today the source is a CSV file; on Day 5 only THIS file changes to use SQLite,
while the routes and the JSON they return stay the same.
"""
import csv
import unicodedata
from collections import Counter

from flask import current_app

from app.services.demo_sightings import (
    DEMO_SIGHTINGS_BY_REGION,
    DEMO_TOP_RECORDED_SPECIES,
    DEMO_TOTAL_SIGHTINGS,
)

# IUCN categories in order of extinction risk (most at risk first)
STATUS_ORDER = ["EX", "EW", "CR", "EN", "VU", "NT", "LC", "DD", "NE"]
THREATENED = {"CR", "EN", "VU"}
CATEGORIES = ["Mammal", "Bird", "Reptile", "Amphibian", "Fish", "Invertebrate"]

# Species shown on the Home page (ids from species.csv)
FEATURED_IDS = [1, 2, 3]


# ---------- Loading and converting ----------

def _load_rows():
    """Read every row of the species CSV as a dict keyed by column name."""
    path = current_app.config["SPECIES_CSV"]
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def _fold(text):
    """Lower-case and remove accents, so 'Kākāpō' and 'kakapo' compare equal."""
    # NFKD splits 'ā' into 'a' + an accent mark; encoding to ASCII drops the accent
    return unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()


def _slugify(name):
    """'Kākāpō' -> 'kakapo', 'Sumatran orangutan' -> 'sumatran-orangutan'."""
    return "-".join(_fold(name).split())


def _to_json(row):
    """Convert a CSV row (snake_case strings) into the API's JSON shape (camelCase, typed)."""
    return {
        "id": int(row["id"]),
        "commonName": row["common_name"],
        "scientificName": row["scientific_name"],
        "category": row["category"],
        "iucnStatus": row["iucn_status"],
        "region": row["region"],
        "habitat": row["habitat"],
        "diet": row["diet"],
        "summary": row["summary"],
        # Optional photo: the frontend shows a fallback if the file doesn't exist
        "imageUrl": f"images/species/{_slugify(row['common_name'])}.jpg",
        "imageCredit": None,
    }


# ---------- Queries used by the routes ----------

def list_species(search=None, category=None, status=None, habitat=None):
    """All species matching every filter that was given (filters are optional)."""
    results = []
    for row in _load_rows():
        if search:
            term = _fold(search)
            if term not in _fold(row["common_name"]) and term not in _fold(row["scientific_name"]):
                continue  # skip this row, move on to the next
        if category and row["category"].lower() != category.lower():
            continue
        if status and row["iucn_status"] != status.upper():
            continue
        if habitat and row["habitat"].lower() != habitat.lower():
            continue
        results.append(_to_json(row))
    return results


def get_species(species_id):
    """One species by id, or None if there is no such species."""
    for row in _load_rows():
        if int(row["id"]) == species_id:
            return _to_json(row)
    return None


def featured_species():
    """The species highlighted on the Home page, in FEATURED_IDS order."""
    by_id = {int(row["id"]): row for row in _load_rows()}
    return [_to_json(by_id[i]) for i in FEATURED_IDS if i in by_id]


def dashboard_data():
    """Every number the dashboard needs, calculated from the data in one pass."""
    rows = _load_rows()
    status_counter = Counter(row["iucn_status"] for row in rows)

    threatened_total = sum(status_counter[s] for s in THREATENED)
    habitats = {row["habitat"] for row in rows}  # a set keeps only unique values

    category_threats = []
    for category in CATEGORIES:
        in_category = [row for row in rows if row["category"] == category]
        threatened = sum(1 for row in in_category if row["iucn_status"] in THREATENED)
        category_threats.append({
            "category": category,
            "threatened": threatened,
            "notThreatened": len(in_category) - threatened,
        })

    return {
        "summary": {
            "totalSpecies": len(rows),
            "threatenedSpecies": threatened_total,
            "totalSightings": DEMO_TOTAL_SIGHTINGS,
            "totalHabitats": len(habitats),
            "isDemo": True,  # sightings are still demo data
        },
        "statusCounts": [
            {"status": s, "count": status_counter[s]}
            for s in STATUS_ORDER
            if status_counter[s] > 0
        ],
        "categoryThreats": category_threats,
        "sightingsByRegion": DEMO_SIGHTINGS_BY_REGION,
        "topRecordedSpecies": DEMO_TOP_RECORDED_SPECIES,
        "sightingsAreDemo": True,
    }