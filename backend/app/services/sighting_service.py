"""
Sightings: validation, location privacy, photo handling and queries.

Rules that matter for a conservation app:
  * Exact locations of threatened animals can help poachers, so coordinates are
    rounded BEFORE they are stored, and photos are re-encoded to remove GPS metadata.
  * Every sighting is a demonstration or an unverified submission, and is labelled that way.
"""
import io
import math
import uuid
from datetime import date, timedelta

from flask import current_app
from PIL import Image, UnidentifiedImageError
from sqlalchemy import func, or_, select
from sqlalchemy.orm import joinedload

from app.extensions import db
from app.models import Habitat, Sighting, Species
from app.models.species import fold

REGIONS = [
    "Africa", "Antarctic", "Arctic", "Asia", "Europe",
    "Global oceans", "North America", "Oceania", "South America",
]
THREATENED = {"CR", "EN", "VU"}
SOURCES = {"demo", "user"}
EARLIEST_DATE = date(1950, 1, 1)
MAX_ANIMALS = 10_000
MAX_DESCRIPTION = 1000
MAX_IMAGE_SIDE = 1600       # photos are shrunk to at most 1600 px on their longest side

# Sightings anyone can see: only those an administrator has approved (Day 12).
# New submissions stay hidden while pending, and rejected ones stay hidden for good.
PUBLIC_STATUSES = ("approved",)


# ---------- Location privacy ----------

def generalise(latitude: float, longitude: float, iucn_status: str) -> tuple[float, float]:
    """Round coordinates so they show an area, not a spot.

    Threatened species: nearest 0.5° (roughly 50 km). Others: nearest 0.1° (roughly 10 km).
    """
    step = 0.5 if iucn_status in THREATENED else 0.1
    snap = lambda value: round(round(value / step) * step, 1)  # second round() removes 0.30000000004
    return snap(latitude), snap(longitude)


def precision_km(iucn_status: str) -> int:
    return 50 if iucn_status in THREATENED else 10


# ---------- Validation ----------

class ValidationError(Exception):
    """Raised with a {field: message} dict when a submission is not acceptable."""

    def __init__(self, fields: dict[str, str]):
        super().__init__("Validation failed")
        self.fields = fields


def _number(raw, field, errors, kind=float):
    """Parse a number from form text, recording an error instead of crashing."""
    try:
        value = kind(raw)
    except (TypeError, ValueError):
        errors[field] = "Enter a number." if kind is float else "Enter a whole number."
        return None
    if kind is float and not math.isfinite(value):   # rejects 'nan' and 'inf'
        errors[field] = "Enter a number."
        return None
    return value


def validate_submission(form) -> dict:
    """Check every field of a submitted sighting. Returns clean values or raises ValidationError.

    The frontend validates too, but anyone can send requests without the frontend,
    so the server must never trust what it receives.
    """
    errors: dict[str, str] = {}
    clean: dict = {}

    # Species: must exist
    species_id = _number(form.get("speciesId"), "speciesId", errors, int) if form.get("speciesId") else None
    if species_id is None and "speciesId" not in errors:
        errors["speciesId"] = "Choose a species."
    elif species_id is not None:
        species = db.session.get(Species, species_id)
        if species is None:
            errors["speciesId"] = "Choose a species from the list."
        else:
            clean["species"] = species

    # Date: real calendar date, not in the future, not absurdly old
    raw_date = (form.get("observedOn") or "").strip()
    try:
        observed_on = date.fromisoformat(raw_date)
        # +1 day: the server clock may be behind a user in a timezone ahead of it (e.g. Adelaide)
        if observed_on > date.today() + timedelta(days=1):
            errors["observedOn"] = "The date can't be in the future."
        elif observed_on < EARLIEST_DATE:
            errors["observedOn"] = "Enter a date from 1950 onwards."
        else:
            clean["observed_on"] = observed_on
    except ValueError:
        errors["observedOn"] = "Enter a date as YYYY-MM-DD." if raw_date else "Enter the date of the sighting."

    # Location name and region
    location = (form.get("locationName") or "").strip()
    if len(location) < 2:
        errors["locationName"] = "Describe the location (at least 2 characters)."
    elif len(location) > 120:
        errors["locationName"] = "Keep the location under 120 characters."
    else:
        clean["location_name"] = location

    region = form.get("region") or ""
    if region not in REGIONS:
        errors["region"] = "Choose a region."
    else:
        clean["region"] = region

    # Coordinates
    lat = _number(form.get("latitude"), "latitude", errors) if form.get("latitude") else None
    if lat is None and "latitude" not in errors:
        errors["latitude"] = "Enter a latitude."
    if lat is not None and not -90 <= lat <= 90:
        errors["latitude"] = "Latitude must be between -90 and 90."
    lon = _number(form.get("longitude"), "longitude", errors) if form.get("longitude") else None
    if lon is None and "longitude" not in errors:
        errors["longitude"] = "Enter a longitude."
    if lon is not None and not -180 <= lon <= 180:
        errors["longitude"] = "Longitude must be between -180 and 180."
    if "latitude" not in errors and "longitude" not in errors:
        clean["latitude"], clean["longitude"] = lat, lon

    # Habitat: optional, but must exist if given
    if form.get("habitatId"):
        habitat_id = _number(form.get("habitatId"), "habitatId", errors, int)
        if habitat_id is not None:
            habitat = db.session.get(Habitat, habitat_id)
            if habitat is None:
                errors["habitatId"] = "Choose a habitat from the list."
            else:
                clean["habitat"] = habitat

    # Number of animals
    count = None
    if not form.get("animalCount"):
        errors["animalCount"] = "Enter how many animals you saw."
    else:
        count = _number(form.get("animalCount"), "animalCount", errors, int)
    if count is not None and not 1 <= count <= MAX_ANIMALS:
        errors["animalCount"] = f"Enter a number from 1 to {MAX_ANIMALS:,}."
    elif count is not None:
        clean["animal_count"] = count

    # Description: optional
    description = (form.get("description") or "").strip()
    if len(description) > MAX_DESCRIPTION:
        errors["description"] = f"Keep the description under {MAX_DESCRIPTION} characters."
    clean["description"] = description or None

    if errors:
        raise ValidationError(errors)
    return clean


# ---------- Photos ----------

def save_image(upload) -> str:
    """Check, clean and store an uploaded photo. Returns the stored file name.

    1. Size limit, so nobody fills the disk.
    2. Pillow must be able to decode it: renaming virus.exe to photo.jpg doesn't get through.
    3. Re-encode as a fresh JPEG: this drops EXIF metadata, including GPS coordinates
       that would reveal exactly where the photo was taken.
    4. A random file name: the user's file name is never used on disk (no path tricks).
    """
    data = upload.read(current_app.config["MAX_IMAGE_BYTES"] + 1)
    if len(data) > current_app.config["MAX_IMAGE_BYTES"]:
        raise ValidationError({"image": "The photo must be 2 MB or smaller."})
    if not data:
        raise ValidationError({"image": "The photo file is empty."})

    try:
        with Image.open(io.BytesIO(data)) as img:
            if img.format not in ("JPEG", "PNG", "WEBP"):
                raise ValidationError({"image": "Upload a JPEG, PNG or WebP image."})
            img.load()                                   # fully decode; corrupt files fail here
            img = img.convert("RGB")                     # JPEG has no transparency
            img.thumbnail((MAX_IMAGE_SIDE, MAX_IMAGE_SIDE))
            folder = current_app.config["UPLOAD_FOLDER"]
            folder.mkdir(parents=True, exist_ok=True)
            name = f"{uuid.uuid4().hex}.jpg"
            img.save(folder / name, "JPEG", quality=85)  # no exif= argument, so no metadata is written
            return name
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise ValidationError({"image": "That file isn't a readable image."})


# ---------- Create ----------

def create_sighting(form, upload=None) -> dict:
    """Validate and save a user submission. It starts as 'pending' until an admin reviews it."""
    clean = validate_submission(form)
    species = clean["species"]
    image_name = save_image(upload) if upload and upload.filename else None

    lat, lon = generalise(clean["latitude"], clean["longitude"], species.iucn_status)
    sighting = Sighting(
        species=species,
        observed_on=clean["observed_on"],
        location_name=clean["location_name"],
        region=clean["region"],
        latitude=lat,
        longitude=lon,
        habitat=clean.get("habitat"),
        animal_count=clean["animal_count"],
        description=clean["description"],
        image_url=image_name,
        source="user",
        status="pending",
    )
    db.session.add(sighting)
    db.session.commit()
    return sighting.to_dict()


# ---------- Demo data ----------

def seed_demo_sightings(rows: list[dict]) -> int:
    """Insert demonstration sightings, generalised by the same rule as real submissions."""
    species = {s.id: s for s in db.session.scalars(select(Species))}
    for row in rows:
        sp = species[int(row["species_id"])]
        lat, lon = generalise(float(row["latitude"]), float(row["longitude"]), sp.iucn_status)
        db.session.add(Sighting(
            species=sp,
            observed_on=date.fromisoformat(row["observed_on"]),
            location_name=row["location_name"],
            region=row["region"],
            latitude=lat,
            longitude=lon,
            habitat=sp.habitat,                # demo records use the species' main habitat
            animal_count=int(row["animal_count"]),
            description=row["description"],
            source="demo",
            status="approved",
        ))
    db.session.commit()
    return len(rows)


# ---------- Read ----------

def list_sightings(search=None, species_id=None, region=None, source=None, page=1, per_page=12):
    """Visible sightings, newest observation first, one page at a time."""
    query = (
        select(Sighting)
        .join(Sighting.species)
        .where(Sighting.status.in_(PUBLIC_STATUSES))
        .options(joinedload(Sighting.species), joinedload(Sighting.habitat))
    )
    if search:
        text = fold(search)
        query = query.where(or_(
            Species.search_text.contains(text, autoescape=True),
            func.lower(Sighting.location_name).contains(search.lower(), autoescape=True),
        ))
    if species_id:
        query = query.where(Sighting.species_id == species_id)
    if region:
        query = query.where(Sighting.region == region)
    if source:
        query = query.where(Sighting.source == source)

    total = db.session.scalar(select(func.count()).select_from(query.subquery()))
    pages = max(1, math.ceil(total / per_page))
    page = min(page, pages)                     # asking for page 99 of 3 gives page 3
    items = db.session.scalars(
        query.order_by(Sighting.observed_on.desc(), Sighting.id.desc())
        .limit(per_page).offset((page - 1) * per_page)
    ).all()

    return {
        "count": len(items),
        "total": total,
        "page": page,
        "pages": pages,
        "perPage": per_page,
        "items": [s.to_dict() for s in items],
    }


def get_sighting(sighting_id: int):
    sighting = db.session.get(Sighting, sighting_id)
    if sighting is None or sighting.status not in PUBLIC_STATUSES:
        return None
    return sighting.to_dict()


# ---------- Dashboard figures ----------

def dashboard_figures(top_n: int = 8) -> dict:
    """Totals for the dashboard, counted from the sightings table."""
    visible = Sighting.status.in_(PUBLIC_STATUSES)
    total = db.session.scalar(select(func.count(Sighting.id)).where(visible))
    has_demo = db.session.scalar(select(func.count(Sighting.id)).where(visible, Sighting.source == "demo")) > 0

    by_region = db.session.execute(
        select(Sighting.region, func.count(Sighting.id)).where(visible)
        .group_by(Sighting.region).order_by(func.count(Sighting.id).desc(), Sighting.region)
    ).all()
    top_species = db.session.execute(
        select(Species.common_name, func.count(Sighting.id))
        .join(Sighting.species).where(visible)
        .group_by(Species.id).order_by(func.count(Sighting.id).desc(), Species.common_name)
        .limit(top_n)
    ).all()

    return {
        "total": total,
        "has_demo": has_demo,
        "by_region": [{"label": r, "count": n} for r, n in by_region],
        "top_species": [{"label": name, "count": n} for name, n in top_species],
    }