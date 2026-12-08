"""
Load the CSV files in datasets/processed/ into the database.

Runs automatically for empty tables (see create_app), and on demand with:
    flask --app run seed-db --reset
"""
import csv

import click
from flask import current_app

from app.extensions import db
from app.models import ConservationProfile, Habitat, Sighting, Species
from app.services.sighting_service import seed_demo_sightings


def read_csv(path) -> list[dict]:
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def seed_species() -> int:
    """Insert habitats and species from the CSV. Returns the number of species added."""
    rows = read_csv(current_app.config["SPECIES_CSV"])

    # 1. Habitats: one row per distinct name, created before the species that use them
    habitats = {}
    for name in sorted({row["habitat"] for row in rows}):
        habitats[name] = Habitat(name=name)
        db.session.add(habitats[name])

    # 2. Species: keep the CSV ids so URLs like /species/16 never change between reseeds
    for row in rows:
        db.session.add(Species(
            id=int(row["id"]),
            common_name=row["common_name"],
            scientific_name=row["scientific_name"],
            category=row["category"],
            iucn_status=row["iucn_status"],
            region=row["region"],
            diet=row["diet"],
            summary=row["summary"],
            habitat=habitats[row["habitat"]],  # SQLAlchemy fills in habitat_id for us
        ))

    db.session.commit()  # save everything in one transaction: all rows or none
    return len(rows)


def seed_conservation() -> int:
    """Insert conservation profiles. Every species_id must already exist in the species table."""
    path = current_app.config["CONSERVATION_CSV"]
    if not path.exists():
        current_app.logger.warning("No conservation file at %s; skipping profiles", path)
        return 0

    rows = read_csv(path)
    for row in rows:
        db.session.add(ConservationProfile(
            species_id=int(row["species_id"]),
            population_trend=row["population_trend"],
            trend_source=row["trend_source"],
            trend_source_url=row["trend_source_url"],
            threats_text=row["threats"],
            actions_text=row["actions"],
        ))
    db.session.commit()
    return len(rows)


def seed_sightings() -> int:
    """Insert the demonstration sightings, if the CSV has been generated."""
    path = current_app.config["DEMO_SIGHTINGS_CSV"]
    if not path.exists():
        current_app.logger.warning(
            "No demo sightings at %s. Run: python datasets/scripts/make_demo_sightings.py", path
        )
        return 0
    return seed_demo_sightings(read_csv(path))


def seed_if_empty() -> None:
    """Called at startup: fill each empty table, leave tables that have data alone.

    Checking each table separately means an older database gets new tables
    filled (conservation on Day 7, demo sightings on Day 8) without touching its species.
    """
    if db.session.query(Species).first() is None:
        current_app.logger.info("Seeded %s species", seed_species())
    if db.session.query(ConservationProfile).first() is None:
        count = seed_conservation()
        if count:
            current_app.logger.info("Seeded %s conservation profiles", count)
    if db.session.query(Sighting).first() is None:
        count = seed_sightings()
        if count:
            current_app.logger.info("Seeded %s demo sightings", count)


@click.command("seed-db")
@click.option("--reset", is_flag=True, help="Delete all tables and rebuild them first.")
def seed_db_command(reset: bool) -> None:
    """Command-line entry point: flask --app run seed-db [--reset]"""
    if reset:
        db.drop_all()
        db.create_all()
        click.echo("Dropped and recreated all tables.")
    if db.session.query(Species).first() is not None:
        click.echo("Database already has species. Use --reset to rebuild it.")
        return
    click.echo(f"Seeded {seed_species()} species.")
    click.echo(f"Seeded {seed_conservation()} conservation profiles.")
    click.echo(f"Seeded {seed_sightings()} demo sightings.")