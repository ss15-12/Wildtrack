"""
Load datasets/processed/species.csv into the database.

Runs automatically when the database is empty (see create_app), and on demand with:
    flask --app run seed-db --reset
"""
import csv

import click
from flask import current_app

from app.extensions import db
from app.models import Habitat, Species


def seed_species() -> int:
    """Insert habitats and species from the CSV. Returns the number of species added."""
    path = current_app.config["SPECIES_CSV"]
    with open(path, newline="", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))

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


def seed_if_empty() -> None:
    """Called at startup: fill a brand-new database, leave an existing one alone."""
    if db.session.query(Species).first() is None:
        count = seed_species()
        current_app.logger.info("Seeded database with %s species", count)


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