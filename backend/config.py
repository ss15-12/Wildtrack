import os
from pathlib import Path

from sqlalchemy.engine import URL

# backend/ folder, and the project root one level above it
BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BACKEND_DIR.parent


def sqlite_url(path: Path) -> URL:
    """Build a SQLite URL safely, even if the path contains spaces (e.g. C:\\Users\\Jo Smith)."""
    return URL.create("sqlite", database=str(path))


class Config:
    """Settings shared by the whole app. Values come from the environment
    when set, falling back to safe development defaults."""

    # Used to sign data (admin tokens on Day 12). The real value will come from .env.
    SECRET_KEY = os.environ.get("SECRET_KEY", "dev-only-change-me")

    # Debug mode: auto-reload on code changes plus detailed error pages.
    # NEVER enable in production. Set FLASK_DEBUG=0 when deploying.
    DEBUG = os.environ.get("FLASK_DEBUG", "1") == "1"

    # Source CSV used to seed the database
    SPECIES_CSV = Path(
        os.environ.get("SPECIES_CSV", PROJECT_ROOT / "datasets" / "processed" / "species.csv")
    )

    # Population trends, threats and actions for threatened species (Day 7)
    CONSERVATION_CSV = Path(
        os.environ.get("CONSERVATION_CSV", PROJECT_ROOT / "datasets" / "processed" / "conservation.csv")
    )

    # The database: a single file, database/wildtrack.db (git-ignored, rebuilt from the CSV)
    SQLALCHEMY_DATABASE_URI = os.environ.get("DATABASE_URL") or sqlite_url(
        PROJECT_ROOT / "database" / "wildtrack.db"
    )

    # Which websites may call this API from a browser (comma-separated list)
    CORS_ORIGINS = os.environ.get("CORS_ORIGINS", "http://localhost:4200").split(",")