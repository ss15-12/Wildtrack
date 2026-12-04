import os
from pathlib import Path

# backend/ folder, and the project root one level above it
BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BACKEND_DIR.parent


class Config:
    """Settings shared by the whole app. Values come from the environment
    when set, falling back to safe development defaults."""

    # Used to sign data (admin tokens on Day 12). The real value will come from .env.
    SECRET_KEY = os.environ.get("SECRET_KEY", "dev-only-change-me")

    # Debug mode: auto-reload on code changes plus detailed error pages.
    # NEVER enable in production. Set FLASK_DEBUG=0 when deploying.
    DEBUG = os.environ.get("FLASK_DEBUG", "1") == "1"

    # Where the species data lives (replaced by SQLite on Day 5)
    SPECIES_CSV = Path(
        os.environ.get("SPECIES_CSV", PROJECT_ROOT / "datasets" / "processed" / "species.csv")
    )

    # Which websites may call this API from a browser (comma-separated list)
    CORS_ORIGINS = os.environ.get("CORS_ORIGINS", "http://localhost:4200").split(",")