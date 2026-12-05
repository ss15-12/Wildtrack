"""Import every model here so SQLAlchemy knows all tables before create_all() runs."""
from app.models.habitat import Habitat
from app.models.sighting import Sighting
from app.models.species import Species

__all__ = ["Habitat", "Sighting", "Species"]