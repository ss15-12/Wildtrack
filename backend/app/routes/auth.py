from flask import Blueprint, g, jsonify, request

from app.services import auth_service

auth_bp = Blueprint("auth", __name__)


@auth_bp.post("/login")
def login():
    """POST /api/auth/login {"username": "...", "password": "..."} -> {token, username, expiresAt}"""
    body = request.get_json(silent=True) or {}
    username = str(body.get("username") or "").strip()
    password = str(body.get("password") or "")
    if not username or not password:
        return jsonify(error="Bad request", message="Enter your username and password."), 400

    key = f"{request.remote_addr}|{username.lower()}"
    throttle = auth_service.throttle()
    wait = throttle.retry_after(key)
    if wait:
        # 429 Too Many Requests, with Retry-After telling the client how long to wait
        return jsonify(error="Too many attempts",
                       message="Too many failed sign-ins. Try again later.", retryAfter=wait), 429, {
            "Retry-After": str(wait)
        }

    admin = auth_service.authenticate(username, password)
    if admin is None:
        throttle.failed(key)
        # The same message for a wrong username and a wrong password: don't reveal which usernames exist
        return jsonify(error="Unauthorised", message="Incorrect username or password."), 401

    throttle.succeeded(key)
    return jsonify(auth_service.issue_token(admin))


@auth_bp.get("/me")
@auth_service.admin_required
def me():
    """GET /api/auth/me: who the token belongs to. The frontend uses it to check a stored session."""
    return jsonify(username=g.admin.username)