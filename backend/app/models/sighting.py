from datetime import date, datetime, timezone

from sqlalchemy import CheckConstraint, Date, DateTime, Float, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.extensions import db


class Sighting(db.Model):
    """
    One wildlife observation. The table is created today and filled from Day 8,
    when the sightings form starts saving records.
    """

    __tablename__ = "sightings"
    __table_args__ = (
        # The database itself rejects impossible values, even if app code has a bug
        CheckConstraint("animal_count >= 1", name="ck_sighting_count_positive"),
        CheckConstraint("latitude BETWEEN -90 AND 90", name="ck_sighting_latitude"),
        CheckConstraint("longitude BETWEEN -180 AND 180", name="ck_sighting_longitude"),
        CheckConstraint("source IN ('demo', 'gbif', 'user')", name="ck_sighting_source"),
        CheckConstraint("status IN ('pending', 'approved', 'rejected')", name="ck_sighting_status"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    species_id: Mapped[int] = mapped_column(ForeignKey("species.id"), index=True)
    observed_on: Mapped[date] = mapped_column(Date)
    location_name: Mapped[str] = mapped_column(String(120))
    # Generalised coordinates (rounded) to protect threatened species
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    region: Mapped[str] = mapped_column(String(60), index=True)
    habitat_id: Mapped[int | None] = mapped_column(ForeignKey("habitats.id"))
    animal_count: Mapped[int] = mapped_column(default=1)
    description: Mapped[str | None] = mapped_column(Text)
    image_url: Mapped[str | None] = mapped_column(String(300))
    source: Mapped[str] = mapped_column(String(10), default="user")
    status: Mapped[str] = mapped_column(String(10), default="pending")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    species: Mapped["Species"] = relationship()
    habitat: Mapped["Habitat | None"] = relationship()

    def __repr__(self):
        return f"<Sighting {self.id} species={self.species_id} on {self.observed_on}>"