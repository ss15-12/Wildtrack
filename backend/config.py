import os  # gives access to environment variables


class Config:
    """Settings shared by the whole app. Values come from the environment
    when set, falling back to safe development defaults."""

    # Used to sign data (admin tokens on Day 12). The real value will come from .env.
    SECRET_KEY = os.environ.get("SECRET_KEY", "dev-only-change-me")

    # Debug mode: auto-reload on code changes plus detailed error pages.
    # NEVER enable in production. Set FLASK_DEBUG=0 when deploying.
    DEBUG = os.environ.get("FLASK_DEBUG", "1") == "1"