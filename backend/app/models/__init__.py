"""Import every model here so SQLAlchemy knows all tables before create_all() runs."""
from app.models.admin import AdminUser, SightingReview
from app.models.conservation import ConservationProfile
from app.models.habitat import Habitat
from app.models.sighting import Sighting
from app.models.species import Species

__all__ = ["AdminUser", "ConservationProfile", "Habitat", "Sighting", "SightingReview", "Species"]