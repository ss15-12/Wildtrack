"""
Map data (Day 9): every visible sighting as a small point for the Leaflet map.

Coordinates in the database are already generalised (see sighting_service.generalise),
so nothing more precise than 10–50 km can leak through this endpoint.
"""
from sqlalchemy import select
from sqlalchemy.orm import joinedload

from app.extensions import db
from app.models import Sighting, Species
from app.services.sighting_service import PUBLIC_STATUSES, precision_km

# A safety cap: the map never asks the database for an unlimited list
MAX_MAP_POINTS = 2000


def map_points(species_id=None, region=None, source=None, iucn_status=None) -> dict:
    """Visible sightings matching the filters, newest first, without paging."""
    query = (
        select(Sighting)
        .join(Sighting.species)
        .where(Sighting.status.in_(PUBLIC_STATUSES))
        .options(joinedload(Sighting.species))
        .order_by(Sighting.observed_on.desc(), Sighting.id.desc())
        .limit(MAX_MAP_POINTS)
    )
    if species_id:
        query = query.where(Sighting.species_id == species_id)
    if region:
        query = query.where(Sighting.region == region)
    if source:
        query = query.where(Sighting.source == source)
    if iucn_status:
        query = query.where(Species.iucn_status == iucn_status)

    # Only the fields the map needs: smaller responses than the full sighting history
    items = [
        {
            "id": s.id,
            "speciesId": s.species_id,
            "speciesName": s.species.common_name,
            "iucnStatus": s.species.iucn_status,
            "latitude": s.latitude,
            "longitude": s.longitude,
            "precisionKm": precision_km(s.species.iucn_status),
            "observedOn": s.observed_on.isoformat(),
            "locationName": s.location_name,
            "animalCount": s.animal_count,
            "source": s.source,
            "status": s.status,
        }
        for s in db.session.scalars(query)
    ]
    return {"count": len(items), "items": items}