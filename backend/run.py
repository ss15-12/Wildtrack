from app import create_app  # imports create_app from app/__init__.py

app = create_app()

# Only runs when you execute `python run.py` directly,
# not when another tool imports this file (e.g. gunicorn on Day 14)
if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=app.config["DEBUG"])