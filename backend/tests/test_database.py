"""Database-level tests: models, relationships, seeding and constraints."""
from datetime import date

import pytest
from sqlalchemy.exc import IntegrityError

from app.extensions import db
from app.models import Habitat, Sighting, Species
from app.seed import seed_if_empty


def test_seed_creates_species_and_habitats(app):
    with app.app_context():
        assert db.session.query(Species).count() == 4
        assert db.session.query(Habitat).count() == 2


def test_species_habitat_relationship_works_both_ways(app):
    with app.app_context():
        tiger = db.session.get(Species, 1)
        assert tiger.habitat.name == "Tropical forest"            # species -> habitat
        assert tiger in tiger.habitat.species                       # habitat -> species


def test_search_text_is_filled_automatically(app):
    with app.app_context():
        kakapo = db.session.get(Species, 2)
        assert kakapo.search_text == "test kakapo strigops habroptilus"


def test_seeding_twice_does_not_duplicate(app):
    with app.app_context():
        seed_if_empty()  # database already has data, so this must do nothing
        assert db.session.query(Species).count() == 4


def test_database_rejects_impossible_sighting(app):
    with app.app_context():
        db.session.add(Sighting(
            species_id=1, observed_on=date(2026, 12, 1), location_name="Test",
            latitude=200, longitude=0, region="Asia",   # latitude 200 is impossible
        ))
        with pytest.raises(IntegrityError):              # the CHECK constraint fires
            db.session.commit()
        db.session.rollback()


def test_valid_sighting_gets_defaults(app):
    with app.app_context():
        sighting = Sighting(
            species_id=1, observed_on=date(2026, 12, 1), location_name="Test reserve",
            latitude=-1.5, longitude=101.2, region="Asia",
        )
        db.session.add(sighting)
        db.session.commit()
        assert sighting.id is not None
        assert sighting.animal_count == 1
        assert sighting.source == "user"
        assert sighting.status == "pending"
        assert sighting.species.common_name == "Test tiger"


def test_database_rejects_sighting_for_unknown_species(app):
    with app.app_context():
        db.session.add(Sighting(
            species_id=999, observed_on=date(2026, 12, 1), location_name="Test",  # no species 999
            latitude=0, longitude=0, region="Asia",
        ))
        with pytest.raises(IntegrityError):              # the foreign key is enforced
            db.session.commit()
        db.session.rollback()