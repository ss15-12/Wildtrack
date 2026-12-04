from flask import Blueprint, jsonify, request

from app.services import species_service
from app.services.species_service import CATEGORIES, STATUS_ORDER

species_bp = Blueprint("species", __name__)


@species_bp.get("")
def list_species():
    """GET /api/species?search=&category=&status=&habitat="""
    # request.args holds the query string; .get() returns None when a filter is absent
    search = request.args.get("search", "").strip() or None
    category = request.args.get("category") or None
    status = request.args.get("status") or None
    habitat = request.args.get("habitat") or None

    # Validate inputs: reject values we know can't be right, with a helpful message
    if status and status.upper() not in STATUS_ORDER:
        return jsonify(error="Bad request", message=f"Unknown status '{status}'. Use one of: {', '.join(STATUS_ORDER)}."), 400
    if category and category.capitalize() not in CATEGORIES:
        return jsonify(error="Bad request", message=f"Unknown category '{category}'. Use one of: {', '.join(CATEGORIES)}."), 400
    if search and len(search) > 100:
        return jsonify(error="Bad request", message="Search text must be 100 characters or fewer."), 400

    items = species_service.list_species(search, category, status, habitat)
    return jsonify(count=len(items), items=items)


@species_bp.get("/featured")
def featured():
    """GET /api/species/featured: species highlighted on the Home page."""
    items = species_service.featured_species()
    return jsonify(count=len(items), items=items)


@species_bp.get("/<int:species_id>")
def get_one(species_id):
    """GET /api/species/7: <int:...> only matches whole numbers and converts them to int."""
    species = species_service.get_species(species_id)
    if species is None:
        return jsonify(error="Not found", message=f"No species with id {species_id}."), 404
    return jsonify(species)