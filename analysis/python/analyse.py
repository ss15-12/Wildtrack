"""
WildTrack Python analysis (Day 10).

Part 1 - the WildTrack species dataset (datasets/processed/species.csv + conservation.csv):
    conservation status by animal group, habitats, population trends, threats.
Part 2 - real GBIF occurrence records (if gbif_download.py has been run):
    load -> clean step by step -> generalise locations -> summarise by year, month, state, record type.

Outputs:
    analysis/outputs/analytics.json      - everything the Analytics page shows (read by Flask, committed)
    analysis/outputs/cleaning_report.md  - what each cleaning step removed (committed)
    datasets/processed/gbif_occurrences_clean.csv - cleaned, generalised records for R on Day 11
                                                    (git-ignored: large, and rebuildable from the DOI)

Run from the project root, with the backend virtual environment active:
    python analysis/python/analyse.py
"""
import json
import sys
import zipfile
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

PROJECT_ROOT = Path(__file__).resolve().parents[2]
SPECIES_CSV = PROJECT_ROOT / "datasets" / "processed" / "species.csv"
CONSERVATION_CSV = PROJECT_ROOT / "datasets" / "processed" / "conservation.csv"
GBIF_METADATA = PROJECT_ROOT / "datasets" / "processed" / "gbif_download.json"
CLEAN_CSV = PROJECT_ROOT / "datasets" / "processed" / "gbif_occurrences_clean.csv"
OUTPUT_DIR = PROJECT_ROOT / "analysis" / "outputs"

STATUS_ORDER = ["CR", "EN", "VU", "NT", "LC"]
THREATENED = {"CR", "EN", "VU"}
CATEGORY_ORDER = ["Mammal", "Bird", "Reptile", "Amphibian", "Fish", "Invertebrate"]
TREND_ORDER = ["Decreasing", "Stable", "Increasing", "Unknown"]
MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

# Only these columns of GBIF's SIMPLE_CSV are needed (it has ~50)
GBIF_COLUMNS = [
    "gbifID", "speciesKey", "decimalLatitude", "decimalLongitude", "coordinateUncertaintyInMeters",
    "eventDate", "year", "month", "stateProvince", "basisOfRecord", "occurrenceStatus",
]
NUMBER_COLUMNS = ["speciesKey", "decimalLatitude", "decimalLongitude", "coordinateUncertaintyInMeters",
                  "year", "month"]
MAX_UNCERTAINTY_M = 10_000      # records only known to within >10 km are too vague to place

# GBIF's stateProvince is free text typed by each data publisher: "NSW", "New South Wales", "N.S.W."...
AU_STATES = {
    "new south wales": "New South Wales", "nsw": "New South Wales", "n.s.w.": "New South Wales",
    "queensland": "Queensland", "qld": "Queensland", "qld.": "Queensland",
    "victoria": "Victoria", "vic": "Victoria", "vic.": "Victoria",
    "tasmania": "Tasmania", "tas": "Tasmania", "tas.": "Tasmania",
    "south australia": "South Australia", "sa": "South Australia",
    "western australia": "Western Australia", "wa": "Western Australia",
    "northern territory": "Northern Territory", "nt": "Northern Territory",
    "australian capital territory": "Australian Capital Territory", "act": "Australian Capital Territory",
}
NO_STATE = "Not recorded / at sea"


class CleaningError(Exception):
    """Cleaning went badly wrong (for example every record removed): explain it, write nothing."""


def pct(share: float) -> str:
    """0.825 -> '83%'. Rounds halves up, like JavaScript's Math.round on the dashboard."""
    return f"{int(share * 100 + 0.5)}%"


def plural(category: str) -> str:
    return category if category == "Fish" else category + "s"


# =====================================================================
# Part 1: the WildTrack species dataset
# =====================================================================

def analyse_species(species: pd.DataFrame, conservation: pd.DataFrame) -> dict:
    species = species.assign(threatened=species["iucn_status"].isin(THREATENED))

    # Cross-tabulation: rows = animal group, columns = IUCN category, cells = number of species
    table = (
        pd.crosstab(species["category"], species["iucn_status"])
        .reindex(index=CATEGORY_ORDER, columns=STATUS_ORDER, fill_value=0)
    )
    status_by_category = []
    for category, row in table.iterrows():
        total = int(row.sum())
        threatened = int(row[["CR", "EN", "VU"]].sum())
        status_by_category.append({
            "category": category, **{s: int(row[s]) for s in STATUS_ORDER},
            "total": total, "threatened": threatened,
            "threatenedShare": round(threatened / total, 3) if total else 0,
        })

    habitats = (
        species.groupby("habitat")["threatened"].agg(threatened="sum", total="count")
        .assign(notThreatened=lambda d: d["total"] - d["threatened"])
        .sort_values(["threatened", "total"], ascending=False)
    )
    habitat_by_threat = [
        {"habitat": h, "threatened": int(r["threatened"]), "notThreatened": int(r["notThreatened"])}
        for h, r in habitats.iterrows()
    ]

    trends = conservation["population_trend"].value_counts().reindex(TREND_ORDER, fill_value=0)
    # One row per (species, threat): "explode" turns "A|B" into two rows
    threats = conservation["threats"].str.split("|").explode().str.strip().value_counts()

    # Plain-language findings, computed from the numbers above
    overall = species["threatened"].mean()
    shares = sorted(status_by_category, key=lambda r: r["threatenedShare"], reverse=True)
    decreasing = int(trends["Decreasing"])
    insights = [
        f"{species['threatened'].sum()} of {len(species)} species ({pct(overall)}) are threatened. "
        "WildTrack deliberately over-represents threatened species, so this is not a share of all wildlife.",
        f"{plural(shares[0]['category'])} have the highest threatened share in this dataset "
        f"({shares[0]['threatened']} of {shares[0]['total']}).",
        f"{decreasing} of {int(trends.sum())} threatened species have a decreasing population trend; "
        f"{int(trends['Increasing'])} are increasing.",
        f"The most common threat is '{threats.index[0]}', listed for {int(threats.iloc[0])} species.",
    ]

    return {
        "total": len(species),
        "threatened": int(species["threatened"].sum()),
        "statusByCategory": status_by_category,
        "habitatByThreat": habitat_by_threat,
        "trendCounts": [{"trend": t, "count": int(c)} for t, c in trends.items()],
        "threatCounts": [{"threat": t, "count": int(c)} for t, c in threats.items()],
        "insights": insights,
    }


# =====================================================================
# Part 2: GBIF occurrences
# =====================================================================

def load_gbif(zip_path: Path) -> pd.DataFrame:
    """Read the occurrence table inside GBIF's zip. SIMPLE_CSV is tab-separated, despite the name.

    Every column is read as text first, then tidied: stray spaces, Windows line endings and
    quote marks are stripped, so "PRESENT", ' present' and '"PRESENT"' all become PRESENT.
    Only then are the number columns converted. Reading defensively like this means one
    formatting quirk in a 400,000-row file can't silently break every cleaning step.
    """
    with zipfile.ZipFile(zip_path) as z:
        name = next(n for n in z.namelist() if n.endswith(".csv"))
        with z.open(name) as f:
            df = pd.read_csv(
                f, sep="\t", quoting=3,                 # 3 = QUOTE_NONE: quotes are ordinary text here
                usecols=lambda c: tidy(c) in GBIF_COLUMNS,
                dtype=str, keep_default_na=False, on_bad_lines="warn", low_memory=False,
            )
    df.columns = [tidy(c) for c in df.columns]
    for column in df.columns:
        df[column] = df[column].map(tidy).replace("", pd.NA)
    for column in NUMBER_COLUMNS:
        df[column] = pd.to_numeric(df[column], errors="coerce")   # anything unreadable becomes missing
    for column in ("occurrenceStatus", "basisOfRecord"):
        df[column] = df[column].str.upper()
    return df


def tidy(value) -> str:
    """'  "PRESENT"\r ' -> 'PRESENT'"""
    return str(value).strip().strip('"').strip()


def normalise_state(value) -> str:
    if pd.isna(value) or not str(value).strip():
        return NO_STATE
    key = str(value).strip().lower().replace(" (state)", "")
    return AU_STATES.get(key, "Other / unclear")


def generalise(series: pd.Series, threatened: pd.Series) -> pd.Series:
    """Same rule as the backend: nearest 0.5 degrees for threatened species, 0.1 degrees otherwise."""
    step = threatened.map({True: 0.5, False: 0.1})
    return ((series / step).round() * step).round(1)


def clean_gbif(raw: pd.DataFrame, species_lookup: pd.DataFrame, year_from: int, year_to: int):
    """Apply each cleaning rule in turn, recording how many rows it removed.

    Returns (clean DataFrame, list of step reports).
    """
    steps = []
    df = raw

    def keep(mask, step, why, column=None):
        nonlocal df
        before = len(df)
        if before and not mask.any():
            # Safety check: a rule that removes EVERY record is almost always a data-format problem,
            # not real data. Stop with the evidence instead of writing an empty analysis.
            sample = df[column].value_counts(dropna=False).head(5).to_dict() if column else {}
            raise CleaningError(f"The step '{step}' would remove all {before:,} records. "
                                f"Most common values of {column}: {sample}" if column else
                                f"The step '{step}' would remove all {before:,} records.")
        df = df[mask]
        steps.append({"step": step, "description": why, "removed": before - len(df), "remaining": len(df)})

    steps.append({"step": "Downloaded", "description": "Records in the GBIF download",
                  "removed": 0, "remaining": len(df)})
    # Only an explicit ABSENT is removed; a blank status is treated as present
    keep(df["occurrenceStatus"].fillna("PRESENT") != "ABSENT",
         "Absence records", "Records saying the species was NOT found", column="occurrenceStatus")
    keep(df["decimalLatitude"].notna() & df["decimalLongitude"].notna() & df["year"].notna(),
         "Missing coordinates or year", "Can't be placed on a map or a timeline", column="decimalLatitude")
    keep(df["decimalLatitude"].between(-90, 90) & df["decimalLongitude"].between(-180, 180)
         & ~((df["decimalLatitude"] == 0) & (df["decimalLongitude"] == 0)),
         "Impossible coordinates", "Outside the globe, or exactly 0,0 (a common data-entry default)")
    keep(df["coordinateUncertaintyInMeters"].isna() | (df["coordinateUncertaintyInMeters"] <= MAX_UNCERTAINTY_M),
         "Imprecise locations", f"Location only known to within more than {MAX_UNCERTAINTY_M // 1000} km")
    keep(df["year"].between(year_from, year_to),
         "Outside the year range", f"Not between {year_from} and {year_to}", column="year")
    keep(~df["basisOfRecord"].fillna("").isin(["FOSSIL_SPECIMEN", "LIVING_SPECIMEN"]),
         "Fossils and captive animals", "Fossil specimens and living specimens (zoos, aquariums) aren't wild sightings")
    keep(df["speciesKey"].isin(species_lookup.index),
         "Other species", "Records matched to a species outside the WildTrack list", column="speciesKey")
    keep(~df.duplicated(subset=["speciesKey", "decimalLatitude", "decimalLongitude", "eventDate"]),
         "Duplicates", "Same species, place and date: usually one sighting shared by several databases")

    # Enrich and generalise. assign() returns a new DataFrame, so the raw data is never modified.
    info = species_lookup.loc[df["speciesKey"].astype("int64")].reset_index(drop=True)
    df = df.reset_index(drop=True)
    threatened = info["iucn_status"].isin(THREATENED)
    clean = pd.DataFrame({
        "species_id": info["species_id"],
        "common_name": info["common_name"],
        "iucn_status": info["iucn_status"],
        "year": df["year"].astype(int),
        "month": df["month"].astype("Int64"),        # nullable integer: some records have no month
        "state": df["stateProvince"].map(normalise_state),
        "basis_of_record": df["basisOfRecord"].fillna("UNKNOWN"),
        "latitude": generalise(df["decimalLatitude"], threatened),
        "longitude": generalise(df["decimalLongitude"], threatened),
    })
    return clean, steps


def analyse_gbif(clean: pd.DataFrame, steps: list, metadata: dict) -> dict:
    years = list(range(metadata["yearFrom"], metadata["yearTo"] + 1))
    order = [s["speciesId"] for s in metadata["species"]]
    names = {s["speciesId"]: s["commonName"] for s in metadata["species"]}

    # Records per species per year: a pivot table, then one chart series per species
    per_year = (clean.pivot_table(index="species_id", columns="year", values="state", aggfunc="count", fill_value=0)
                .reindex(index=order, columns=years, fill_value=0))
    per_month = (clean.dropna(subset=["month"])
                 .pivot_table(index="species_id", columns="month", values="state", aggfunc="count", fill_value=0)
                 .reindex(index=order, columns=range(1, 13), fill_value=0))
    per_state = (clean.pivot_table(index="state", columns="species_id", values="year", aggfunc="count", fill_value=0)
                 .reindex(columns=order, fill_value=0))
    per_state = per_state.loc[per_state.sum(axis=1).sort_values(ascending=False).index]
    basis = clean["basis_of_record"].value_counts()

    species_rows = []
    for sid in order:
        rows = clean[clean["species_id"] == sid]
        species_rows.append({
            "speciesId": sid,
            "commonName": names[sid],
            "iucnStatus": rows["iucn_status"].iloc[0] if len(rows) else None,
            "records": len(rows),
            "share": round(len(rows) / len(clean), 3) if len(clean) else 0,
            "states": int(rows.loc[rows["state"] != NO_STATE, "state"].nunique()),
            # Distinct generalised grid cells: a rough measure of how widely records are spread
            "gridCells": int(rows[["latitude", "longitude"]].drop_duplicates().shape[0]),
        })

    return {
        "download": {k: metadata.get(k) for k in
                     ("downloadKey", "doi", "doiUrl", "citation", "createdAt", "license", "country", "yearFrom", "yearTo")},
        "rawRecords": steps[0]["remaining"],
        "cleanRecords": len(clean),
        "cleaning": steps,
        "species": species_rows,
        "byYear": {"years": years, "series": [
            {"speciesId": sid, "commonName": names[sid], "counts": [int(v) for v in per_year.loc[sid]]} for sid in order]},
        "byMonth": {"months": MONTHS, "series": [
            {"speciesId": sid, "commonName": names[sid], "counts": [int(v) for v in per_month.loc[sid]]} for sid in order]},
        "byState": {"states": list(per_state.index), "series": [
            {"speciesId": sid, "commonName": names[sid], "counts": [int(v) for v in per_state[sid]]} for sid in order]},
        "basisOfRecord": [{"basis": b, "count": int(c)} for b, c in basis.items()],
        "insights": gbif_insights(clean, species_rows, per_year, per_month, basis, steps),
    }


def gbif_insights(clean, species_rows, per_year, per_month, basis, steps):
    insights = []
    if clean.empty:
        return ["No records were left after cleaning."]

    top = max(species_rows, key=lambda r: r["records"])
    insights.append(f"{top['commonName']} accounts for {pct(top['share'])} of the cleaned records.")

    removed = steps[0]["remaining"] - len(clean)
    biggest = max(steps[1:], key=lambda s: s["removed"])
    insights.append(f"Cleaning removed {removed:,} of {steps[0]['remaining']:,} records "
                    f"({pct(removed / steps[0]['remaining'])}). The biggest single reason: {biggest['step'].lower()} "
                    f"({biggest['removed']:,}).")

    totals = per_year.sum(axis=0)
    first, last = totals.iloc[0], totals.iloc[-1]
    if first > 0:
        change = (last - first) / first
        insights.append(f"Records per year went from {int(first):,} in {totals.index[0]} to {int(last):,} in "
                        f"{totals.index[-1]} ({change:+.0%}). This mostly reflects how many people record wildlife "
                        "(for example through citizen-science apps), not a change in animal numbers.")

    for sid, counts in per_month.iterrows():
        total = counts.sum()
        if total >= 50 and counts.max() >= 2 * (total / 12):      # a clear seasonal peak
            name = next(r["commonName"] for r in species_rows if r["speciesId"] == sid)
            peak = MONTHS[int(counts.idxmax()) - 1]
            insights.append(f"{name} records peak in {peak}, with {pct(counts.max() / total)} of the year's records.")

    human = basis.get("HUMAN_OBSERVATION", 0) / basis.sum()
    insights.append(f"{pct(human)} of records are human observations; the rest are mostly machine "
                    "observations, specimens and material samples.")
    return insights


# =====================================================================
# Outputs
# =====================================================================

def write_report(steps: list, metadata: dict, path: Path):
    lines = [
        "# GBIF cleaning report", "",
        f"Download: {metadata['citation']}", "",
        "| Step | Why | Removed | Remaining |", "|---|---|---:|---:|",
        *[f"| {s['step']} | {s['description']} | {s['removed']:,} | {s['remaining']:,} |" for s in steps],
        "", "Coordinates in the cleaned file are generalised: nearest 0.5° for threatened species, "
        "0.1° for others.", "",
    ]
    path.write_text("\n".join(lines), encoding="utf-8")


def run(species_csv=SPECIES_CSV, conservation_csv=CONSERVATION_CSV, metadata_json=GBIF_METADATA,
        output_dir=OUTPUT_DIR, clean_csv=CLEAN_CSV) -> dict:
    species = pd.read_csv(species_csv)
    conservation = pd.read_csv(conservation_csv)
    print(f"Loaded {len(species)} species and {len(conservation)} conservation profiles")

    result = {
        "generatedAt": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "species": analyse_species(species, conservation),
        "gbif": None,
    }

    if metadata_json.exists():
        metadata = json.loads(metadata_json.read_text(encoding="utf-8"))
        zip_path = metadata_json.parents[2] / metadata["zipFile"]
        if not zip_path.exists():
            print(f"GBIF zip not found at {zip_path}. Run gbif_download.py --key {metadata['downloadKey']}")
        else:
            raw = load_gbif(zip_path)
            print(f"Loaded {len(raw):,} GBIF records")
            lookup = (species.merge(pd.DataFrame(metadata["species"]), left_on="id", right_on="speciesId")
                      .rename(columns={"id": "species_id"})
                      .set_index("gbifTaxonKey")[["species_id", "common_name", "iucn_status"]])
            clean, steps = clean_gbif(raw, lookup, metadata["yearFrom"], metadata["yearTo"])
            for s in steps[1:]:
                print(f"  - {s['step']:<30} removed {s['removed']:>8,}")
            print(f"Kept {len(clean):,} records")

            clean_csv.parent.mkdir(parents=True, exist_ok=True)
            clean.to_csv(clean_csv, index=False)
            output_dir.mkdir(parents=True, exist_ok=True)
            write_report(steps, metadata, output_dir / "cleaning_report.md")
            result["gbif"] = analyse_gbif(clean, steps, metadata)
    else:
        print("No GBIF download yet (run gbif_download.py first); writing the species analysis only")

    output_dir.mkdir(parents=True, exist_ok=True)
    (output_dir / "analytics.json").write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {output_dir / 'analytics.json'}")
    return result


if __name__ == "__main__":
    try:
        run()
    except CleaningError as e:
        print(f"\nStopped: {e}\nanalytics.json was NOT updated.", file=sys.stderr)
        sys.exit(1)