from flask import Blueprint, jsonify

from app.services import species_service

dashboard_bp = Blueprint("dashboard", __name__)


@dashboard_bp.get("")
def dashboard():
    """GET /api/dashboard: everything the dashboard page needs in one response."""
    return jsonify(species_service.dashboard_data())