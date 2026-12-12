from pathlib import Path

from flask import Flask, jsonify
from flask_cors import CORS
from sqlalchemy.engine import make_url

from config import DEV_SECRET_KEY, Config
from app.extensions import db


def create_app(config_class=Config):
    """Application factory: builds and returns a configured Flask app."""
    app = Flask(__name__)                 # __name__ tells Flask where this package lives
    app.config.from_object(config_class)  # copy every UPPERCASE attribute of Config into app.config
    app.json.sort_keys = False            # keep JSON keys in the order we write them

    # Admin tokens are signed with SECRET_KEY: with the public default, anyone could forge one
    if not app.config["DEBUG"] and not app.config.get("TESTING") and app.config["SECRET_KEY"] == DEV_SECRET_KEY:
        raise RuntimeError("Set the SECRET_KEY environment variable before running with FLASK_DEBUG=0.")

    # Allow the Angular dev server (a different origin) to call /api/* from the browser
    CORS(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}})

    # Connect SQLAlchemy to this app, then create any missing tables and seed an empty database
    ensure_sqlite_folder(app.config["SQLALCHEMY_DATABASE_URI"])
    db.init_app(app)
    from app import models  # noqa: F401  (registers every table with SQLAlchemy)
    from app.seed import seed_db_command, seed_if_empty

    with app.app_context():
        db.create_all()   # creates tables that don't exist yet; never deletes data
        seed_if_empty()   # fills any table that is still empty

    from app.cli import create_admin_command

    app.cli.add_command(seed_db_command)       # enables: flask --app run seed-db
    app.cli.add_command(create_admin_command)  # enables: flask --app run create-admin <username>

    # Register blueprints: each one is an API "chapter" with its own URL prefix
    from app.routes.admin import admin_bp
    from app.routes.analytics import analytics_bp
    from app.routes.auth import auth_bp
    from app.routes.dashboard import dashboard_bp
    from app.routes.endangered import endangered_bp
    from app.routes.habitats import habitats_bp
    from app.routes.health import health_bp
    from app.routes.sightings import sightings_bp
    from app.routes.species import species_bp

    app.register_blueprint(health_bp, url_prefix="/api")
    app.register_blueprint(species_bp, url_prefix="/api/species")
    app.register_blueprint(habitats_bp, url_prefix="/api/habitats")
    app.register_blueprint(dashboard_bp, url_prefix="/api/dashboard")
    app.register_blueprint(endangered_bp, url_prefix="/api/endangered")
    app.register_blueprint(sightings_bp, url_prefix="/api/sightings")
    app.register_blueprint(analytics_bp, url_prefix="/api/analytics")
    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(admin_bp, url_prefix="/api/admin")

    register_error_handlers(app)
    return app


def ensure_sqlite_folder(uri):
    """SQLite creates the database file, but not the folder it lives in, so make that first."""
    url = make_url(uri)
    if url.get_backend_name() == "sqlite" and url.database not in (None, "", ":memory:"):
        Path(url.database).parent.mkdir(parents=True, exist_ok=True)


def register_error_handlers(app):
    """An API should answer in JSON even for errors; Flask's default is an HTML page."""

    @app.errorhandler(404)
    def not_found(error):
        return jsonify(error="Not found", message="This API route does not exist."), 404

    @app.errorhandler(405)
    def method_not_allowed(error):
        return jsonify(error="Method not allowed", message="This route does not support that HTTP method."), 405

    @app.errorhandler(413)
    def too_large(error):
        # Raised by Flask when a request is bigger than MAX_CONTENT_LENGTH (e.g. a huge photo)
        return jsonify(error="Too large", message="The upload is too large. Photos must be 2 MB or smaller."), 413

    @app.errorhandler(500)
    def server_error(error):
        # Never send internal details (stack traces, file paths) to the client
        return jsonify(error="Server error", message="Something went wrong on our side."), 500