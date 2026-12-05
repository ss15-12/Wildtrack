from flask import Blueprint, jsonify

from app.services import species_service

habitats_bp = Blueprint("habitats", __name__)


@habitats_bp.get("")
def list_habitats():
    """GET /api/habitats: every habitat with its species count (used by Day 6 filters)."""
    items = species_service.list_habitats()
    return jsonify(count=len(items), items=items)