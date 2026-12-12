from flask import Blueprint, g, jsonify, request

from app.services import review_service
from app.services.auth_service import admin_required
from app.services.review_service import ReviewError
from app.services.sighting_service import SOURCES

admin_bp = Blueprint("admin", __name__)


@admin_bp.before_request
def require_admin():
    """Runs before EVERY route in this blueprint, so a new admin route can't forget the check."""
    if request.method == "OPTIONS":
        # CORS "preflight": before a cross-site PATCH, the browser asks permission without credentials.
        # Flask answers it automatically; blocking it would break the real request that follows.
        return None
    return admin_required(lambda: None)()     # a 401 response stops the request; None lets it continue


def bad_request(message):
    return jsonify(error="Bad request", message=message), 400


@admin_bp.get("/sightings")
def list_sightings():
    """GET /api/admin/sightings?status=pending|approved|rejected&source=&page=&perPage="""
    status = request.args.get("status", "pending")
    source = request.args.get("source") or None
    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("perPage", 10, type=int)

    if status not in review_service.STATUSES:
        return bad_request("Status must be pending, approved or rejected.")
    if source and source not in SOURCES:
        return bad_request("Source must be 'demo' or 'user'.")
    if page < 1 or not 1 <= per_page <= 50:
        return bad_request("page must be 1 or more, and perPage between 1 and 50.")
    return jsonify(review_service.list_for_review(status, source, page, per_page))


@admin_bp.patch("/sightings/<int:sighting_id>")
def review_sighting(sighting_id):
    """PATCH /api/admin/sightings/7 {"status": "approved" | "rejected", "note": "optional"}"""
    body = request.get_json(silent=True) or {}
    try:
        result = review_service.review(sighting_id, body.get("status"), body.get("note"), g.admin)
    except ReviewError as e:
        return bad_request(str(e))
    if result is None:
        return jsonify(error="Not found", message=f"No sighting with id {sighting_id}."), 404
    return jsonify(result)


@admin_bp.get("/sightings/<int:sighting_id>/reviews")
def review_history(sighting_id):
    """GET /api/admin/sightings/7/reviews: every decision about this sighting, newest first."""
    reviews = review_service.history(sighting_id)
    if reviews is None:
        return jsonify(error="Not found", message=f"No sighting with id {sighting_id}."), 404
    return jsonify(count=len(reviews), items=reviews)