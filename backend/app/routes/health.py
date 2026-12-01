from datetime import datetime, timezone

from flask import Blueprint, jsonify

# "health" is the blueprint's internal name; __name__ helps Flask locate it
health_bp = Blueprint("health", __name__)


@health_bp.get("/health")  # GET /health → with the /api prefix: GET /api/health
def health():
    """Liveness check: proves the server is up and answering."""
    return jsonify(
        status="healthy",
        service="wildtrack-api",
        timestamp=datetime.now(timezone.utc).isoformat(),  # e.g. 2026-12-01T03:44:08+00:00
    )