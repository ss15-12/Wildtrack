"""
Moderation of sightings by administrators (Day 12).

Every user submission starts as 'pending' and is hidden from the public until an admin
approves it. Each decision is stored in sighting_reviews, so there is a history of who
approved or rejected what, and when.
"""
import math

from sqlalchemy import func, select
from sqlalchemy.orm import joinedload

from app.extensions import db
from app.models import AdminUser, Sighting, SightingReview

STATUSES = ("pending", "approved", "rejected")
DECISIONS = ("approved", "rejected")
MAX_NOTE = 500


class ReviewError(Exception):
    """A review request that can't be carried out, with a message for the admin."""


def status_counts() -> dict[str, int]:
    rows = db.session.execute(select(Sighting.status, func.count(Sighting.id)).group_by(Sighting.status)).all()
    counts = dict.fromkeys(STATUSES, 0)
    counts.update({status: n for status, n in rows})
    return counts


def latest_reviews(sighting_ids: list[int]) -> dict[int, SightingReview]:
    """The most recent review of each sighting in the list (one query, not one per sighting)."""
    if not sighting_ids:
        return {}
    newest = (
        select(SightingReview.sighting_id, func.max(SightingReview.id).label("review_id"))
        .where(SightingReview.sighting_id.in_(sighting_ids))
        .group_by(SightingReview.sighting_id)
        .subquery()
    )
    reviews = db.session.scalars(
        select(SightingReview).join(newest, SightingReview.id == newest.c.review_id)
        .options(joinedload(SightingReview.admin))
    )
    return {r.sighting_id: r for r in reviews}


def _with_review(sighting: Sighting, review: SightingReview | None) -> dict:
    return {**sighting.to_dict(), "lastReview": review.to_dict() if review else None}


def list_for_review(status="pending", source=None, page=1, per_page=10) -> dict:
    """Sightings with a given status. Pending ones are listed oldest first (first come, first reviewed)."""
    query = (
        select(Sighting)
        .where(Sighting.status == status)
        .options(joinedload(Sighting.species), joinedload(Sighting.habitat))
    )
    if source:
        query = query.where(Sighting.source == source)
    order = Sighting.created_at.asc() if status == "pending" else Sighting.created_at.desc()

    total = db.session.scalar(select(func.count()).select_from(query.subquery()))
    pages = max(1, math.ceil(total / per_page))
    page = min(page, pages)
    items = db.session.scalars(
        query.order_by(order, Sighting.id).limit(per_page).offset((page - 1) * per_page)
    ).all()
    reviews = latest_reviews([s.id for s in items])

    return {
        "status": status,
        "counts": status_counts(),
        "count": len(items),
        "total": total,
        "page": page,
        "pages": pages,
        "perPage": per_page,
        "items": [_with_review(s, reviews.get(s.id)) for s in items],
    }


def review(sighting_id: int, decision: str, note: str | None, admin: AdminUser) -> dict | None:
    """Approve or reject a sighting and record the decision. None if the sighting doesn't exist."""
    if decision not in DECISIONS:
        raise ReviewError("Decision must be 'approved' or 'rejected'.")
    note = (note or "").strip() or None
    if note and len(note) > MAX_NOTE:
        raise ReviewError(f"Keep the note under {MAX_NOTE} characters.")

    sighting = db.session.get(Sighting, sighting_id)
    if sighting is None:
        return None
    sighting.status = decision
    entry = SightingReview(sighting_id=sighting.id, admin=admin, decision=decision, note=note)
    db.session.add(entry)
    db.session.commit()
    return _with_review(sighting, entry)


def history(sighting_id: int) -> list[dict] | None:
    """Every decision made about one sighting, newest first."""
    if db.session.get(Sighting, sighting_id) is None:
        return None
    reviews = db.session.scalars(
        select(SightingReview).where(SightingReview.sighting_id == sighting_id)
        .options(joinedload(SightingReview.admin)).order_by(SightingReview.id.desc())
    )
    return [r.to_dict() for r in reviews]