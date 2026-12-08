"""
Species data access and calculations.

Routes call these functions and never touch the data source directly.
Day 4 read a CSV file; since Day 5 every function queries the SQLite database.
The function names, arguments and returned JSON are exactly the same,
so the routes and the Angular frontend did not change.
"""
from sqlalchemy import case, func, select

from app.extensions import db
from app.models import Habitat, Species
from app.models.species import fold
from app.services import sighting_service

# IUCN categories in order of extinction risk (most at risk first)
STATUS_ORDER = ["EX", "EW", "CR", "EN", "VU", "NT", "LC", "DD", "NE"]
THREATENED = {"CR", "EN", "VU"}
CATEGORIES = ["Mammal", "Bird", "Reptile", "Amphibian", "Fish", "Invertebrate"]

# Species shown on the Home page
FEATURED_IDS = [1, 2, 3]


def list_species(search=None, category=None, status=None, habitat=None):
    """All species matching every filter that was given (filters are optional)."""
    # Build the query step by step; nothing runs until db.session.scalars() below
    query = select(Species).join(Species.habitat).order_by(Species.id)

    if search:
        # autoescape: a user typing % or _ searches for that character literally
        query = query.where(Species.search_text.contains(fold(search), autoescape=True))
    if category:
        query = query.where(func.lower(Species.category) == category.lower())
    if status:
        query = query.where(Species.iucn_status == status.upper())
    if habitat:
        query = query.where(func.lower(Habitat.name) == habitat.lower())

    return [species.to_dict() for species in db.session.scalars(query)]


def get_species(species_id):
    """One species by id, or None if there is no such species.

    The detail page also gets the conservation profile (None for species that aren't threatened).
    """
    species = db.session.get(Species, species_id)  # looks up by primary key
    if species is None:
        return None
    conservation = species.conservation.to_dict() if species.conservation else None
    return {**species.to_dict(), "conservation": conservation}


def featured_species():
    """The species highlighted on the Home page, in FEATURED_IDS order."""
    found = {s.id: s for s in db.session.scalars(select(Species).where(Species.id.in_(FEATURED_IDS)))}
    return [found[i].to_dict() for i in FEATURED_IDS if i in found]


def list_habitats():
    """Every habitat with how many species live there, alphabetical."""
    return [h.to_dict() for h in db.session.scalars(select(Habitat).order_by(Habitat.name))]


def dashboard_data():
    """Every number the dashboard needs, calculated by the database with GROUP BY."""
    total_species = db.session.scalar(select(func.count(Species.id)))
    total_habitats = db.session.scalar(select(func.count(Habitat.id)))

    # SELECT iucn_status, COUNT(id) FROM species GROUP BY iucn_status
    status_rows = db.session.execute(
        select(Species.iucn_status, func.count(Species.id)).group_by(Species.iucn_status)
    ).all()
    status_counter = dict(status_rows)  # e.g. {'CR': 16, 'EN': 8, ...}
    threatened_total = sum(status_counter.get(s, 0) for s in THREATENED)

    # Per category: total species, and how many of them are threatened
    is_threatened = case((Species.iucn_status.in_(THREATENED), 1), else_=0)
    category_rows = db.session.execute(
        select(Species.category, func.count(Species.id), func.sum(is_threatened))
        .group_by(Species.category)
    ).all()
    by_category = {category: (total, threatened) for category, total, threatened in category_rows}

    category_threats = []
    for category in CATEGORIES:
        total, threatened = by_category.get(category, (0, 0))
        category_threats.append({
            "category": category,
            "threatened": threatened,
            "notThreatened": total - threatened,
        })

    # Since Day 8 the sighting figures come from the sightings table
    sightings = sighting_service.dashboard_figures()

    return {
        "summary": {
            "totalSpecies": total_species,
            "threatenedSpecies": threatened_total,
            "totalSightings": sightings["total"],
            "totalHabitats": total_habitats,
            "isDemo": sightings["has_demo"],   # true while any demonstration records are counted
        },
        "statusCounts": [
            {"status": s, "count": status_counter[s]}
            for s in STATUS_ORDER
            if status_counter.get(s, 0) > 0
        ],
        "categoryThreats": category_threats,
        "sightingsByRegion": sightings["by_region"],
        "topRecordedSpecies": sightings["top_species"],
        "sightingsAreDemo": sightings["has_demo"],
    }