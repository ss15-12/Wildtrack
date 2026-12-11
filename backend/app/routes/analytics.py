import json
import re

from flask import Blueprint, abort, current_app, jsonify, send_from_directory

analytics_bp = Blueprint("analytics", __name__)

# Figure names are simple: lowercase letters, digits, - or _, ending in .png.
# Anything else (like "../config.py") is refused before touching the disk.
FIGURE_NAME = re.compile(r"^[a-z0-9_-]+\.png$")


def read_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


@analytics_bp.get("")
def get_analytics():
    """GET /api/analytics: results of the Python analysis, plus the R statistics if they exist.

    The heavy work (pandas and R on a large GBIF file) happens offline, once. The API only
    serves the small summaries they produced, so the web server needs neither pandas nor R.
    """
    path = current_app.config["ANALYTICS_JSON"]
    if not path.exists():
        return jsonify(
            error="Not found",
            message="The analysis hasn't been run yet. From the project root run: python analysis/python/analyse.py",
        ), 404

    result = read_json(path)
    r_path = current_app.config["R_RESULTS_JSON"]
    # The R step is optional: until it has run, "statistics" is null and the page says so
    result["statistics"] = read_json(r_path) if r_path.exists() else None
    return jsonify(result)


@analytics_bp.get("/figures/<name>")
def get_figure(name):
    """GET /api/analytics/figures/trends.png: a ggplot2 figure drawn by analysis/r/analyse.R."""
    if not FIGURE_NAME.match(name):
        abort(404)
    # send_from_directory also refuses any path that escapes the folder, as a second safeguard
    return send_from_directory(current_app.config["ANALYTICS_FIGURES"], name, max_age=3600)