import json

from flask import Blueprint, current_app, jsonify

analytics_bp = Blueprint("analytics", __name__)


@analytics_bp.get("")
def get_analytics():
    """GET /api/analytics: the results of analysis/python/analyse.py.

    The heavy work (pandas, a large GBIF file) happens offline, once. The API only serves
    the small summary it produced, so the web server stays fast and doesn't need pandas.
    """
    path = current_app.config["ANALYTICS_JSON"]
    if not path.exists():
        return jsonify(
            error="Not found",
            message="The analysis hasn't been run yet. From the project root run: python analysis/python/analyse.py",
        ), 404
    with open(path, encoding="utf-8") as f:
        return jsonify(json.load(f))