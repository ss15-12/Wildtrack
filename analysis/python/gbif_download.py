"""
Download real occurrence records from GBIF (the Global Biodiversity Information Facility).

Why the "download" API and not the search API?
  GBIF downloads get a DOI: a permanent citation link. GBIF's data licences require you
  to cite the data you use, and the DOI is how you do that properly.

What it does:
  1. Looks up each species' GBIF taxon key from its scientific name (datasets/processed/species.csv).
  2. Asks GBIF to prepare a download: these species, recorded in one country, over a range of years.
  3. Waits while GBIF prepares it (usually a few minutes).
  4. Saves the zip to datasets/raw/gbif/ (git-ignored: raw data is big and can be downloaded again)
     and the citation details to datasets/processed/gbif_download.json (committed).

You need a free GBIF account (https://www.gbif.org, "Login" then "Register").
Your username and password are read from environment variables, never from this file:

    $env:GBIF_USER = "your_username"        # the username, not the email address
    $env:GBIF_PWD  = "your_password"
    python analysis/python/gbif_download.py

If the window closes while GBIF is still preparing, resume with the download key it printed:
    python analysis/python/gbif_download.py --key 0012345-261210123456789

Only the Python standard library is used.
"""
import argparse
import base64
import csv
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

API = "https://api.gbif.org/v1"
USER_AGENT = "WildTrackPortfolio/1.0 (https://github.com/ss15-12/Wildtrack; educational project)"

PROJECT_ROOT = Path(__file__).resolve().parents[2]
SPECIES_CSV = PROJECT_ROOT / "datasets" / "processed" / "species.csv"
RAW_DIR = PROJECT_ROOT / "datasets" / "raw" / "gbif"
METADATA_JSON = PROJECT_ROOT / "datasets" / "processed" / "gbif_download.json"

# Australian species from the WildTrack dataset, covering five IUCN categories:
# koala (VU), platypus (NT), green sea turtle (LC), whale shark (EN), great white shark (VU)
DEFAULT_SPECIES_IDS = [11, 15, 28, 33, 34]
DEFAULT_COUNTRY = "AU"
DEFAULT_YEARS = (2016, 2025)        # ten complete years

POLL_SECONDS = 30
MAX_WAIT_MINUTES = 90
FINISHED_BADLY = {"CANCELLED", "KILLED", "FAILED", "SUSPENDED", "FILE_ERASED"}


class GbifError(Exception):
    """A problem worth explaining to the user in plain words (no stack trace)."""


# ---------- HTTP helpers ----------

def _request(url, data=None, auth=None, method=None):
    headers = {"User-Agent": USER_AGENT, "Accept": "application/json"}
    if data is not None:
        headers["Content-Type"] = "application/json"
    if auth:
        token = base64.b64encode(f"{auth[0]}:{auth[1]}".encode()).decode()
        headers["Authorization"] = f"Basic {token}"
    return urllib.request.Request(url, data=data, headers=headers, method=method)


def api_get_json(url):
    with urllib.request.urlopen(_request(url), timeout=60) as response:
        return json.load(response)


def api_post_json(url, body, auth):
    """POST a JSON body and return the response text (GBIF answers a download request with the key)."""
    data = json.dumps(body).encode()
    try:
        with urllib.request.urlopen(_request(url, data=data, auth=auth, method="POST"), timeout=60) as response:
            return response.read().decode().strip()
    except urllib.error.HTTPError as e:
        if e.code == 401:
            raise GbifError("GBIF rejected the login. Check GBIF_USER is your username (not your email) "
                            "and GBIF_PWD is correct.") from e
        if e.code == 420 or e.code == 429:
            raise GbifError("GBIF says you already have downloads running. Wait for them to finish, "
                            "or resume one with --key.") from e
        raise GbifError(f"GBIF refused the download request (HTTP {e.code}): {e.read().decode()[:300]}") from e


def download_file(url, destination: Path):
    """Stream a large file to disk in chunks, so it never has to fit in memory."""
    destination.parent.mkdir(parents=True, exist_ok=True)
    partial = destination.with_suffix(destination.suffix + ".part")
    with urllib.request.urlopen(_request(url), timeout=300) as response, open(partial, "wb") as out:
        while chunk := response.read(1024 * 1024):
            out.write(chunk)
    partial.replace(destination)       # only rename once complete: no half-finished zips


# ---------- Steps ----------

def load_species(ids):
    with open(SPECIES_CSV, newline="", encoding="utf-8") as f:
        rows = {int(r["id"]): r for r in csv.DictReader(f)}
    missing = [i for i in ids if i not in rows]
    if missing:
        raise GbifError(f"Species ids not found in species.csv: {missing}")
    return [rows[i] for i in ids]


def parse_match(result):
    """Read (key, matchType, rank) from a name-match response.

    GBIF has two versions of this endpoint: v1 puts the fields at the top level,
    v2 nests them under "usage" and "diagnostics". This accepts either.
    """
    if "usage" in result:                                   # v2 shape
        usage = result.get("usage") or {}
        return usage.get("key"), (result.get("diagnostics") or {}).get("matchType"), usage.get("rank")
    key = result.get("speciesKey") or result.get("usageKey")   # v1; speciesKey follows synonyms
    return key, result.get("matchType"), result.get("rank")


def match_taxon_key(scientific_name):
    """Ask GBIF's name matcher for the taxon key of a scientific name. Refuses fuzzy guesses."""
    query = urllib.parse.urlencode({"name": scientific_name, "strict": "true"})
    try:
        result = api_get_json(f"{API}/species/match?{query}")
    except urllib.error.HTTPError as e:
        if e.code not in (404, 410):
            raise
        # v1 retired: try the newer endpoint
        query = urllib.parse.urlencode({"scientificName": scientific_name, "strict": "true"})
        result = api_get_json(f"https://api.gbif.org/v2/species/match?{query}")

    key, match_type, rank = parse_match(result)
    if not key or match_type != "EXACT" or (rank or "SPECIES").upper() != "SPECIES":
        raise GbifError(f"GBIF couldn't match '{scientific_name}' exactly (got {match_type}).")
    return int(key)


def build_request_body(taxon_keys, country, year_from, year_to, email=None):
    """The download request: which records we want. Filters run on GBIF's servers, not ours."""
    predicate = {
        "type": "and",
        "predicates": [
            {"type": "in", "key": "TAXON_KEY", "values": [str(k) for k in taxon_keys]},
            {"type": "equals", "key": "COUNTRY", "value": country},
            {"type": "equals", "key": "HAS_COORDINATE", "value": "true"},
            {"type": "equals", "key": "HAS_GEOSPATIAL_ISSUE", "value": "false"},
            {"type": "equals", "key": "OCCURRENCE_STATUS", "value": "PRESENT"},
            {"type": "greaterThanOrEquals", "key": "YEAR", "value": str(year_from)},
            {"type": "lessThanOrEquals", "key": "YEAR", "value": str(year_to)},
        ],
    }
    body = {"format": "SIMPLE_CSV", "predicate": predicate, "sendNotification": bool(email)}
    if email:
        body["notificationAddresses"] = [email]
    return body


def wait_until_ready(key, poll_seconds=POLL_SECONDS, max_minutes=MAX_WAIT_MINUTES, sleep=time.sleep):
    """Check the download's status until GBIF has finished preparing it."""
    deadline = time.monotonic() + max_minutes * 60
    while True:
        info = api_get_json(f"{API}/occurrence/download/{key}")
        status = info.get("status")
        print(f"  status: {status}")
        if status == "SUCCEEDED":
            return info
        if status in FINISHED_BADLY:
            raise GbifError(f"GBIF stopped the download with status {status}.")
        if time.monotonic() > deadline:
            raise GbifError(f"Still not ready after {max_minutes} minutes. Resume later with --key {key}")
        sleep(poll_seconds)


def citation_text(info):
    """GBIF's recommended citation format for a download."""
    created = (info.get("created") or "")[:10]
    doi = info.get("doi")
    return f"GBIF.org ({created}) GBIF Occurrence Download https://doi.org/{doi}"


def write_metadata(info, species, taxon_keys, country, years):
    metadata = {
        "downloadKey": info["key"],
        "doi": info.get("doi"),
        "doiUrl": f"https://doi.org/{info.get('doi')}",
        "citation": citation_text(info),
        "createdAt": info.get("created"),
        "totalRecords": info.get("totalRecords"),
        "license": info.get("license"),
        "country": country,
        "yearFrom": years[0],
        "yearTo": years[1],
        "species": [
            {"speciesId": int(s["id"]), "commonName": s["common_name"],
             "scientificName": s["scientific_name"], "gbifTaxonKey": k}
            for s, k in zip(species, taxon_keys)
        ],
        "zipFile": f"datasets/raw/gbif/{info['key']}.zip",
        "retrievedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }
    METADATA_JSON.write_text(json.dumps(metadata, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return metadata


# ---------- Main ----------

def main(argv=None):
    parser = argparse.ArgumentParser(description="Download GBIF occurrences for WildTrack species.")
    parser.add_argument("--species-ids", type=int, nargs="+", default=DEFAULT_SPECIES_IDS)
    parser.add_argument("--country", default=DEFAULT_COUNTRY, help="ISO 2-letter country code (default AU)")
    parser.add_argument("--from-year", type=int, default=DEFAULT_YEARS[0])
    parser.add_argument("--to-year", type=int, default=DEFAULT_YEARS[1])
    parser.add_argument("--key", help="Resume an existing GBIF download instead of requesting a new one")
    args = parser.parse_args(argv)

    try:
        species = load_species(args.species_ids)
        print("1. Matching species names to GBIF taxon keys")
        taxon_keys = []
        for s in species:
            key = match_taxon_key(s["scientific_name"])
            taxon_keys.append(key)
            print(f"   {s['common_name']:<20} {s['scientific_name']:<28} -> {key}")

        if args.key:
            key = args.key
            print(f"2. Resuming download {key}")
        else:
            user, password = os.environ.get("GBIF_USER"), os.environ.get("GBIF_PWD")
            if not user or not password:
                raise GbifError("Set GBIF_USER and GBIF_PWD first (see the top of this file).")
            body = build_request_body(taxon_keys, args.country, args.from_year, args.to_year,
                                      os.environ.get("GBIF_EMAIL"))
            print(f"2. Requesting a download: {args.country}, {args.from_year}-{args.to_year}")
            key = api_post_json(f"{API}/occurrence/download/request", body, (user, password))
            print(f"   download key: {key}  (keep this: it lets you resume with --key)")

        print("3. Waiting for GBIF to prepare the file (usually a few minutes)")
        info = wait_until_ready(key)

        zip_path = RAW_DIR / f"{key}.zip"
        print(f"4. Downloading {info.get('totalRecords', '?')} records ({info.get('size', 0) / 1e6:.1f} MB)")
        download_file(info.get("downloadLink") or f"{API}/occurrence/download/request/{key}.zip", zip_path)

        metadata = write_metadata(info, species, taxon_keys, args.country, (args.from_year, args.to_year))
        print(f"\nSaved {zip_path.relative_to(PROJECT_ROOT)}")
        print(f"Saved {METADATA_JSON.relative_to(PROJECT_ROOT)}")
        print(f"Cite as: {metadata['citation']}")
        return 0
    except GbifError as e:
        print(f"\nError: {e}", file=sys.stderr)
        return 1
    except urllib.error.URLError as e:
        print(f"\nCouldn't reach GBIF ({e.reason}). Check your internet connection and try again.", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())