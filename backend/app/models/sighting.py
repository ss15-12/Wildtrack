from datetime import date, datetime, timezone

from sqlalchemy import CheckConstraint, Date, DateTime, Float, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.extensions import db


class Sighting(db.Model):
    """One wildlife observation: a demonstration record or a user submission."""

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
    # Generalised coordinates (rounded) to protect threatened species. Exact values are never stored.
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    region: Mapped[str] = mapped_column(String(60), index=True)
    habitat_id: Mapped[int | None] = mapped_column(ForeignKey("habitats.id"))
    animal_count: Mapped[int] = mapped_column(default=1)
    description: Mapped[str | None] = mapped_column(Text)
    # File name only (e.g. "3f2c…e1.jpg"); the file lives in UPLOAD_FOLDER
    image_url: Mapped[str | None] = mapped_column(String(300))
    source: Mapped[str] = mapped_column(String(10), default="user")
    status: Mapped[str] = mapped_column(String(10), default="pending")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    species: Mapped["Species"] = relationship()
    habitat: Mapped["Habitat | None"] = relationship()

    def to_dict(self):
        return {
            "id": self.id,
            "speciesId": self.species_id,
            "speciesName": self.species.common_name,
            "scientificName": self.species.scientific_name,
            "iucnStatus": self.species.iucn_status,
            "observedOn": self.observed_on.isoformat(),
            "locationName": self.location_name,
            "region": self.region,
            "latitude": self.latitude,
            "longitude": self.longitude,
            "habitat": self.habitat.name if self.habitat else None,
            "animalCount": self.animal_count,
            "description": self.description,
            # Relative path: the frontend puts its API address in front of it
            "imagePath": f"sightings/images/{self.image_url}" if self.image_url else None,
            "source": self.source,
            "status": self.status,
            "createdAt": self.created_at.isoformat() if self.created_at else None,
        }

    def __repr__(self):
        return f"<Sighting {self.id} species={self.species_id} on {self.observed_on}>"