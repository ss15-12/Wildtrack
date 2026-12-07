import unicodedata

from sqlalchemy import ForeignKey, String, Text, event
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.extensions import db


def fold(text: str) -> str:
    """Lower-case and remove accents, so 'Kākāpō' and 'kakapo' compare equal."""
    # NFKD splits 'ā' into 'a' + an accent mark; encoding to ASCII drops the accent
    return unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()


class Species(db.Model):
    """One species and its conservation details."""

    __tablename__ = "species"

    id: Mapped[int] = mapped_column(primary_key=True)
    common_name: Mapped[str] = mapped_column(String(120))
    scientific_name: Mapped[str] = mapped_column(String(120), unique=True)
    category: Mapped[str] = mapped_column(String(20), index=True)
    iucn_status: Mapped[str] = mapped_column(String(2), index=True)
    region: Mapped[str] = mapped_column(String(60))
    diet: Mapped[str] = mapped_column(String(40))
    summary: Mapped[str] = mapped_column(Text)

    # Foreign key: each species points at one row in the habitats table
    habitat_id: Mapped[int] = mapped_column(ForeignKey("habitats.id"))
    habitat: Mapped["Habitat"] = relationship(back_populates="species")

    # One-to-one: threatened species have a conservation profile, others have None.
    # uselist=False means species.conservation is a single object, not a list.
    conservation: Mapped["ConservationProfile | None"] = relationship(
        back_populates="species", uselist=False, cascade="all, delete-orphan"
    )

    # Accent-free, lower-case copy of both names, filled in automatically (see below).
    # SQL can't ignore accents by itself, so searches use this column instead.
    search_text: Mapped[str] = mapped_column(String(250), index=True)

    def image_slug(self) -> str:
        """'Kākāpō' -> 'kakapo', 'Sumatran orangutan' -> 'sumatran-orangutan'."""
        return "-".join(fold(self.common_name).split())

    def to_dict(self):
        """The API's JSON shape: camelCase keys. Identical to the Day 4 CSV version."""
        return {
            "id": self.id,
            "commonName": self.common_name,
            "scientificName": self.scientific_name,
            "category": self.category,
            "iucnStatus": self.iucn_status,
            "region": self.region,
            "habitat": self.habitat.name,
            "diet": self.diet,
            "summary": self.summary,
            "imageUrl": f"images/species/{self.image_slug()}.jpg",
            "imageCredit": None,
        }

    def __repr__(self):
        return f"<Species {self.id} {self.common_name} ({self.iucn_status})>"


# Keep search_text in sync whenever a species is inserted or updated (e.g. by the admin on Day 12)
@event.listens_for(Species, "before_insert")
@event.listens_for(Species, "before_update")
def _update_search_text(mapper, connection, species):
    species.search_text = fold(f"{species.common_name} {species.scientific_name}")