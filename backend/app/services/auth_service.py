"""
Admin accounts, login and access checks (Day 12).

How a login works:
  1. The admin sends username + password to POST /api/auth/login.
  2. The password is checked against a salted scrypt hash (the password itself is never stored).
  3. The server returns a TOKEN: a small piece of data {"uid": 1, "v": 1} plus a signature made
     with SECRET_KEY. Nobody without the key can create or change a token without breaking the signature.
  4. The browser sends the token back in every admin request: "Authorization: Bearer <token>".
  5. admin_required checks the signature, the age (tokens expire) and the token version.

This is the same idea as a JWT; itsdangerous, which already comes with Flask, does the signing.
"""
import threading
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from functools import wraps

from flask import current_app, g, jsonify, request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from sqlalchemy import func, select
from werkzeug.security import check_password_hash, generate_password_hash

from app.extensions import db
from app.models import AdminUser

TOKEN_SALT = "wildtrack-admin-login"    # separates these tokens from anything else signed with SECRET_KEY
MIN_PASSWORD_LENGTH = 12
USERNAME_PATTERN = r"^[a-z0-9_.-]{3,40}$"

# Checked when a username doesn't exist, so a wrong username takes as long as a wrong password.
# Otherwise the response time would reveal which usernames are real.
_DUMMY_HASH = generate_password_hash("not-a-real-password")


# ---------- Passwords ----------

def hash_password(password: str) -> str:
    return generate_password_hash(password)          # scrypt with a random salt, by default


def password_problem(password: str) -> str | None:
    """A reason the password is too weak, or None if it's acceptable."""
    if len(password) < MIN_PASSWORD_LENGTH:
        return f"Use at least {MIN_PASSWORD_LENGTH} characters."
    if password.lower() == password or password.upper() == password or not any(c.isdigit() for c in password):
        return "Mix upper-case and lower-case letters with at least one number."
    return None


def create_or_reset_admin(username: str, password: str) -> tuple[AdminUser, bool]:
    """Create an admin, or set a new password for an existing one. Returns (admin, created)."""
    admin = find_admin(username)
    created = admin is None
    if created:
        admin = AdminUser(username=username.lower(), password_hash=hash_password(password))
        db.session.add(admin)
    else:
        admin.password_hash = hash_password(password)
        admin.token_version += 1                      # signs out every existing session
    db.session.commit()
    return admin, created


def find_admin(username: str) -> AdminUser | None:
    return db.session.scalar(select(AdminUser).where(func.lower(AdminUser.username) == username.lower()))


def authenticate(username: str, password: str) -> AdminUser | None:
    """The admin if username and password match, otherwise None (without saying which was wrong)."""
    admin = find_admin(username)
    if admin is None:
        check_password_hash(_DUMMY_HASH, password)    # same work, same timing
        return None
    if not check_password_hash(admin.password_hash, password):
        return None
    admin.last_login_at = datetime.now(timezone.utc)
    db.session.commit()
    return admin


# ---------- Tokens ----------

def _serializer() -> URLSafeTimedSerializer:
    return URLSafeTimedSerializer(current_app.config["SECRET_KEY"], salt=TOKEN_SALT)


def issue_token(admin: AdminUser) -> dict:
    max_age = current_app.config["ADMIN_TOKEN_MAX_AGE"]
    token = _serializer().dumps({"uid": admin.id, "v": admin.token_version})
    expires_at = datetime.now(timezone.utc) + timedelta(seconds=max_age)
    return {"token": token, "username": admin.username, "expiresAt": expires_at.isoformat(timespec="seconds")}


def admin_from_token(token: str) -> AdminUser | None:
    """The admin a token belongs to, or None if it is forged, expired or revoked."""
    try:
        data = _serializer().loads(token, max_age=current_app.config["ADMIN_TOKEN_MAX_AGE"])
    except (SignatureExpired, BadSignature):
        return None
    if not isinstance(data, dict):
        return None
    admin = db.session.get(AdminUser, data.get("uid"))
    if admin is None or admin.token_version != data.get("v"):
        return None
    return admin


def admin_required(view):
    """Decorator for routes only a signed-in admin may use. Sets g.admin for the view."""

    @wraps(view)
    def wrapper(*args, **kwargs):
        header = request.headers.get("Authorization", "")
        scheme, _, token = header.partition(" ")
        admin = admin_from_token(token.strip()) if scheme.lower() == "bearer" and token else None
        if admin is None:
            # 401 = "we don't know who you are" (as opposed to 403 = "we know, and you may not")
            return jsonify(error="Unauthorised", message="Please sign in as an administrator."), 401, {
                "WWW-Authenticate": "Bearer"
            }
        g.admin = admin
        return view(*args, **kwargs)

    return wrapper


# ---------- Brute-force protection ----------

class LoginThrottle:
    """Blocks a login source after too many failed attempts in a time window.

    The key is IP address + username, so someone guessing passwords is slowed down, but they
    can't lock the real admin out from a different address. Kept in memory: enough for one
    server process; a larger site would store it in Redis or the database.
    """

    def __init__(self, max_attempts: int, window_seconds: int, clock=time.monotonic):
        self.max_attempts = max_attempts
        self.window = window_seconds
        self.clock = clock
        self._failures: dict[str, deque] = defaultdict(deque)
        self._lock = threading.Lock()

    def _recent(self, key: str) -> deque:
        failures = self._failures[key]
        while failures and self.clock() - failures[0] > self.window:
            failures.popleft()                          # forget attempts older than the window
        return failures

    def retry_after(self, key: str) -> int:
        """Seconds until this key may try again (0 = allowed now)."""
        with self._lock:
            failures = self._recent(key)
            if len(failures) < self.max_attempts:
                return 0
            return max(1, int(self.window - (self.clock() - failures[0])) + 1)

    def failed(self, key: str) -> None:
        with self._lock:
            self._recent(key).append(self.clock())

    def succeeded(self, key: str) -> None:
        with self._lock:
            self._failures.pop(key, None)


def throttle() -> LoginThrottle:
    """The app's single throttle, created on first use."""
    if "login_throttle" not in current_app.extensions:
        current_app.extensions["login_throttle"] = LoginThrottle(
            current_app.config["LOGIN_MAX_ATTEMPTS"], current_app.config["LOGIN_WINDOW_SECONDS"]
        )
    return current_app.extensions["login_throttle"]