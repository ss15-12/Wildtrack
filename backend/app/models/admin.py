from datetime import datetime, timezone

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.extensions import db


def utc_now():
    return datetime.now(timezone.utc)


class AdminUser(db.Model):
    """Someone allowed to review sightings. Created from the command line, never through the website."""

    __tablename__ = "admin_users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(40), unique=True)
    # A salted, slow hash (werkzeug's scrypt): the password itself is never stored
    password_hash: Mapped[str] = mapped_column(String(255))
    # Part of every login token. Changing the password increases it, which makes all
    # older tokens invalid at once (a "log out everywhere" switch).
    token_version: Mapped[int] = mapped_column(default=1)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    def __repr__(self):
        return f"<AdminUser {self.username}>"


class SightingReview(db.Model):
    """One moderation decision. Kept as a history (audit log): who decided what, and when.

    A separate table rather than new columns on `sightings`, so existing databases gain it
    automatically through create_all() without a migration.
    """

    __tablename__ = "sighting_reviews"
    __table_args__ = (
        CheckConstraint("decision IN ('approved', 'rejected')", name="ck_review_decision"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    sighting_id: Mapped[int] = mapped_column(ForeignKey("sightings.id"), index=True)
    admin_id: Mapped[int] = mapped_column(ForeignKey("admin_users.id"))
    decision: Mapped[str] = mapped_column(String(10))
    note: Mapped[str | None] = mapped_column(Text)
    reviewed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

    admin: Mapped[AdminUser] = relationship()

    def to_dict(self):
        return {
            "decision": self.decision,
            "note": self.note,
            "reviewedBy": self.admin.username,
            "reviewedAt": self.reviewed_at.isoformat(),
        }