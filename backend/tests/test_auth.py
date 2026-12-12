"""Day 12 tests: admin accounts, sign-in, tokens and brute-force protection. Run with: pytest -v"""
import pytest
from flask import Flask
from itsdangerous import URLSafeTimedSerializer

from app import create_app
from app.extensions import db
from app.models import AdminUser
from app.services.auth_service import TOKEN_SALT, LoginThrottle, create_or_reset_admin, password_problem
from config import Config
from tests.conftest import ADMIN_PASSWORD, ADMIN_USERNAME, TestConfig


def login(client, username=ADMIN_USERNAME, password=ADMIN_PASSWORD):
    return client.post("/api/auth/login", json={"username": username, "password": password})


# ---------- Passwords ----------

def test_passwords_are_stored_as_salted_hashes(app, admin_user):
    with app.app_context():
        admin = db.session.query(AdminUser).one()
        assert ADMIN_PASSWORD not in admin.password_hash
        assert admin.password_hash.startswith("scrypt:")
        other, _ = create_or_reset_admin("second", ADMIN_PASSWORD)
        assert other.password_hash != admin.password_hash          # same password, different salt


@pytest.mark.parametrize("password, ok", [
    ("Short-1", False),                    # too short
    ("all-lowercase-123", False),          # no capitals
    ("No-Numbers-Here", False),            # no digit
    ("Correct-Horse-42", True),
])
def test_password_strength_rules(password, ok):
    assert (password_problem(password) is None) == ok


# ---------- Sign-in ----------

def test_login_returns_a_token(client, admin_user):
    response = login(client)
    assert response.status_code == 200
    body = response.get_json()
    assert body["username"] == ADMIN_USERNAME
    assert body["token"] and body["expiresAt"]


def test_username_is_not_case_sensitive(client, admin_user):
    assert login(client, username="RANGER").status_code == 200


@pytest.mark.parametrize("username, password", [
    (ADMIN_USERNAME, "Wrong-Password-1"),
    ("nobody", ADMIN_PASSWORD),
])
def test_wrong_details_get_the_same_answer(client, admin_user, username, password):
    """A wrong username and a wrong password look identical, so usernames can't be discovered."""
    response = login(client, username, password)
    assert response.status_code == 401
    assert response.get_json()["message"] == "Incorrect username or password."


def test_missing_fields_are_a_bad_request(client):
    assert client.post("/api/auth/login", json={"username": "ranger"}).status_code == 400
    assert client.post("/api/auth/login", data="not json").status_code == 400


def test_too_many_failures_block_further_attempts(client, admin_user):
    for _ in range(5):
        assert login(client, password="Wrong-Password-1").status_code == 401
    blocked = login(client)                              # even the right password is refused now
    assert blocked.status_code == 429
    assert int(blocked.headers["Retry-After"]) > 0
    assert login(client, username="someone-else", password="x").status_code == 401   # other usernames unaffected


def test_a_successful_login_clears_earlier_failures(client, admin_user):
    for _ in range(4):
        login(client, password="Wrong-Password-1")
    assert login(client).status_code == 200
    for _ in range(4):
        assert login(client, password="Wrong-Password-1").status_code == 401   # counting starts again


def test_throttle_forgets_failures_after_the_window():
    now = [0.0]
    throttle = LoginThrottle(max_attempts=2, window_seconds=60, clock=lambda: now[0])
    throttle.failed("k")
    throttle.failed("k")
    assert throttle.retry_after("k") == 61
    now[0] = 61.0
    assert throttle.retry_after("k") == 0


# ---------- Tokens ----------

def test_me_needs_a_valid_token(client, admin_headers):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": "Bearer nonsense"}).status_code == 401
    response = client.get("/api/auth/me", headers=admin_headers)
    assert response.get_json() == {"username": ADMIN_USERNAME}


def test_a_token_signed_with_another_key_is_rejected(client, admin_user):
    forged = URLSafeTimedSerializer("attacker-guess", salt=TOKEN_SALT).dumps({"uid": 1, "v": 1})
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {forged}"}).status_code == 401


def test_tokens_expire(admin_user, app, client):
    token = login(client).get_json()["token"]
    app.config["ADMIN_TOKEN_MAX_AGE"] = -1               # every token is now too old
    assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 401


def test_changing_the_password_signs_out_old_sessions(app, client, admin_headers):
    with app.app_context():
        create_or_reset_admin(ADMIN_USERNAME, "Another-Secret-77")
    assert client.get("/api/auth/me", headers=admin_headers).status_code == 401


# ---------- Command line ----------

def test_create_admin_command(app):
    runner = app.test_cli_runner()
    result = runner.invoke(args=["create-admin", "Warden"], input="Strong-Password-9\nStrong-Password-9\n")
    assert result.exit_code == 0, result.output
    assert "Created admin 'warden'" in result.output
    with app.app_context():
        assert db.session.query(AdminUser).filter_by(username="warden").one()


def test_create_admin_refuses_weak_passwords(app):
    result = app.test_cli_runner().invoke(args=["create-admin", "warden"], input="password\npassword\n")
    assert result.exit_code != 0
    assert "too weak" in result.output


def test_create_admin_can_read_the_password_from_the_environment(app, monkeypatch):
    monkeypatch.setenv("WILDTRACK_ADMIN_PASSWORD", "Strong-Password-9")
    result = app.test_cli_runner().invoke(args=["create-admin", "warden", "--from-env"])
    assert result.exit_code == 0, result.output


# ---------- Configuration ----------

def test_production_refuses_to_start_with_the_development_secret():
    class Production(Config):
        DEBUG = False
        SQLALCHEMY_DATABASE_URI = "sqlite://"
        SPECIES_CSV = TestConfig.SPECIES_CSV
        CONSERVATION_CSV = TestConfig.CONSERVATION_CSV
        DEMO_SIGHTINGS_CSV = TestConfig.DEMO_SIGHTINGS_CSV

    with pytest.raises(RuntimeError, match="SECRET_KEY"):
        create_app(Production)
    Production.SECRET_KEY = "a-long-random-production-secret"
    assert isinstance(create_app(Production), Flask)