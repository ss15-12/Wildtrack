"""
Endangered species tracker: threatened species joined with their conservation profiles.

Like species_service, routes call these functions and never query the database themselves.
"""
from sqlalchemy import case, func, select
from sqlalchemy.orm import selectinload

from app.extensions import db
from app.models import ConservationProfile, Species

# IUCN groups these three categories together as "threatened", most at risk first
THREATENED_STATUSES = ["CR", "EN", "VU"]


def _risk_order():
    """SQL CASE expression that sorts CR first, then EN, then VU."""
    return case({status: rank for rank, status in enumerate(THREATENED_STATUSES)}, value=Species.iucn_status)


def list_endangered(status=None, category=None, trend=None, threat=None):
    """Threatened species with a profile, filtered, most at risk first."""
    query = (
        select(Species)
        .join(Species.conservation)                   # inner join: only species that HAVE a profile
        .where(Species.iucn_status.in_(THREATENED_STATUSES))
        .options(selectinload(Species.conservation))  # load all profiles in one extra query, not one per row
        .order_by(_risk_order(), Species.common_name)
    )
    if status:
        query = query.where(Species.iucn_status == status.upper())
    if category:
        query = query.where(func.lower(Species.category) == category.lower())
    if trend:
        query = query.where(func.lower(ConservationProfile.population_trend) == trend.lower())

    species = db.session.scalars(query).all()

    # Threats are a "|" list inside one column, so match them in Python on whole items.
    # (SQL LIKE '%loss%' could match the wrong threat; with ~30 rows, Python is plenty fast.)
    if threat:
        wanted = threat.lower()
        species = [s for s in species if wanted in (t.lower() for t in s.conservation.threats)]

    return [{**s.to_dict(), "conservation": s.conservation.to_dict()} for s in species]


def status_counts():
    """How many species are in each threatened category (unfiltered, for the summary tiles)."""
    rows = dict(db.session.execute(
        select(Species.iucn_status, func.count(Species.id))
        .where(Species.iucn_status.in_(THREATENED_STATUSES))
        .group_by(Species.iucn_status)
    ).all())
    return [{"status": s, "count": rows.get(s, 0)} for s in THREATENED_STATUSES]


def threat_options():
    """Every threat used by at least one profile, with how many species it affects (most common first)."""
    counts = {}
    for profile in db.session.scalars(select(ConservationProfile)):
        for t in profile.threats:
            counts[t] = counts.get(t, 0) + 1
    return [{"threat": t, "count": n} for t, n in sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))]