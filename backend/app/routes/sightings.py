import re

from flask import Blueprint, abort, current_app, jsonify, request, send_from_directory

from app.services import map_service, sighting_service
from app.services.sighting_service import REGIONS, SOURCES, ValidationError
from app.services.species_service import STATUS_ORDER

sightings_bp = Blueprint("sightings", __name__)

# Stored photo names are always 32 hex characters + .jpg (see save_image)
SAFE_IMAGE_NAME = re.compile(r"^[0-9a-f]{32}\.jpg$")


def bad_request(message):
    return jsonify(error="Bad request", message=message), 400


@sightings_bp.get("")
def list_sightings():
    """GET /api/sightings?search=&speciesId=&region=&source=&page=&perPage="""
    search = request.args.get("search", "").strip() or None
    region = request.args.get("region") or None
    source = request.args.get("source") or None
    # type=int turns "abc" into the default instead of crashing
    species_id = request.args.get("speciesId", type=int)
    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("perPage", 12, type=int)

    if search and len(search) > 100:
        return bad_request("Search text must be 100 characters or fewer.")
    if region and region not in REGIONS:
        return bad_request(f"Unknown region '{region}'.")
    if source and source not in SOURCES:
        return bad_request("Source must be 'demo' or 'user'.")
    if page < 1 or not 1 <= per_page <= 50:
        return bad_request("page must be 1 or more, and perPage between 1 and 50.")

    return jsonify(sighting_service.list_sightings(search, species_id, region, source, page, per_page))


@sightings_bp.get("/map")
def map_points():
    """GET /api/sightings/map?speciesId=&region=&source=&iucnStatus= : every point for the Leaflet map."""
    region = request.args.get("region") or None
    source = request.args.get("source") or None
    iucn_status = (request.args.get("iucnStatus") or "").upper() or None
    species_id = request.args.get("speciesId", type=int)

    if region and region not in REGIONS:
        return bad_request(f"Unknown region '{region}'.")
    if source and source not in SOURCES:
        return bad_request("Source must be 'demo' or 'user'.")
    if iucn_status and iucn_status not in STATUS_ORDER:
        return bad_request(f"Unknown IUCN status '{iucn_status}'.")

    return jsonify(map_service.map_points(species_id, region, source, iucn_status))


@sightings_bp.get("/<int:sighting_id>")
def get_sighting(sighting_id):
    sighting = sighting_service.get_sighting(sighting_id)
    if sighting is None:
        return jsonify(error="Not found", message=f"No sighting with id {sighting_id}."), 404
    return jsonify(sighting)


@sightings_bp.post("")
def create_sighting():
    """POST /api/sightings as multipart/form-data (text fields + optional 'image' file)."""
    try:
        sighting = sighting_service.create_sighting(request.form, request.files.get("image"))
    except ValidationError as e:
        # 422 Unprocessable Content: the request was understood, but the values aren't acceptable
        return jsonify(error="Validation failed", message="Please correct the highlighted fields.", fields=e.fields), 422
    # 201 Created, plus a Location header pointing at the new record
    return jsonify(sighting), 201, {"Location": f"/api/sightings/{sighting['id']}"}


@sightings_bp.get("/images/<name>")
def sighting_image(name):
    """Serve an uploaded photo. Only names we generated are allowed, so ../../secret.txt can't work."""
    if not SAFE_IMAGE_NAME.match(name):
        abort(404)
    response = send_from_directory(current_app.config["UPLOAD_FOLDER"], name, mimetype="image/jpeg")
    response.headers["X-Content-Type-Options"] = "nosniff"   # browsers must treat it as an image, nothing else
    return response