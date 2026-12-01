from flask import Flask, jsonify

from config import Config  # works because run.py's folder (backend/) is on Python's import path


def create_app(config_class=Config):
    """Application factory: builds and returns a configured Flask app."""
    app = Flask(__name__)                 # __name__ tells Flask where this package lives
    app.config.from_object(config_class)  # copy every UPPERCASE attribute of Config into app.config
    app.json.sort_keys = False            # keep JSON keys in the order we write them

    # Register blueprints: each one is an API "chapter" with its own URL prefix
    from app.routes.health import health_bp
    app.register_blueprint(health_bp, url_prefix="/api")

    # An API should answer in JSON even for errors; Flask's default is an HTML page
    @app.errorhandler(404)
    def not_found(error):
        return jsonify(error="Not found", message="This API route does not exist."), 404

    return app