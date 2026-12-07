from flask import Blueprint, jsonify, request

from app.models.conservation import POPULATION_TRENDS
from app.services import endangered_service
from app.services.endangered_service import THREATENED_STATUSES
from app.services.species_service import CATEGORIES

endangered_bp = Blueprint("endangered", __name__)


def bad_request(message):
    return jsonify(error="Bad request", message=message), 400


@endangered_bp.get("")
def list_endangered():
    """GET /api/endangered?status=&category=&trend=&threat="""
    status = request.args.get("status") or None
    category = request.args.get("category") or None
    trend = request.args.get("trend") or None
    threat = request.args.get("threat", "").strip() or None

    # Only CR, EN and VU belong on this page: anything else is a mistake in the request
    if status and status.upper() not in THREATENED_STATUSES:
        return bad_request(f"Unknown status '{status}'. Use one of: {', '.join(THREATENED_STATUSES)}.")
    if category and category.capitalize() not in CATEGORIES:
        return bad_request(f"Unknown category '{category}'. Use one of: {', '.join(CATEGORIES)}.")
    if trend and trend.capitalize() not in POPULATION_TRENDS:
        return bad_request(f"Unknown trend '{trend}'. Use one of: {', '.join(POPULATION_TRENDS)}.")
    if threat and len(threat) > 60:
        return bad_request("Threat must be 60 characters or fewer.")

    items = endangered_service.list_endangered(status, category, trend, threat)
    return jsonify(
        count=len(items),
        statusCounts=endangered_service.status_counts(),
        threats=endangered_service.threat_options(),
        items=items,
    )