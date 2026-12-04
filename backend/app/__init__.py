from flask import Flask, jsonify
from flask_cors import CORS

from config import Config


def create_app(config_class=Config):
    """Application factory: builds and returns a configured Flask app."""
    app = Flask(__name__)                 # __name__ tells Flask where this package lives
    app.config.from_object(config_class)  # copy every UPPERCASE attribute of Config into app.config
    app.json.sort_keys = False            # keep JSON keys in the order we write them

    # Allow the Angular dev server (a different origin) to call /api/* from the browser
    CORS(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}})

    # Register blueprints: each one is an API "chapter" with its own URL prefix
    from app.routes.dashboard import dashboard_bp
    from app.routes.health import health_bp
    from app.routes.species import species_bp

    app.register_blueprint(health_bp, url_prefix="/api")
    app.register_blueprint(species_bp, url_prefix="/api/species")
    app.register_blueprint(dashboard_bp, url_prefix="/api/dashboard")

    register_error_handlers(app)
    return app


def register_error_handlers(app):
    """An API should answer in JSON even for errors; Flask's default is an HTML page."""

    @app.errorhandler(404)
    def not_found(error):
        return jsonify(error="Not found", message="This API route does not exist."), 404

    @app.errorhandler(405)
    def method_not_allowed(error):
        return jsonify(error="Method not allowed", message="This route does not support that HTTP method."), 405

    @app.errorhandler(500)
    def server_error(error):
        # Never send internal details (stack traces, file paths) to the client
        return jsonify(error="Server error", message="Something went wrong on our side."), 500