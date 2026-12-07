from sqlalchemy import CheckConstraint, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.extensions import db

# The four trend values the IUCN Red List uses
POPULATION_TRENDS = ["Increasing", "Stable", "Decreasing", "Unknown"]


class ConservationProfile(db.Model):
    """Conservation details for one threatened species (one-to-one with Species)."""

    __tablename__ = "conservation_profiles"
    __table_args__ = (
        # The database itself rejects any trend outside the four allowed values
        CheckConstraint(
            "population_trend IN ('Increasing', 'Stable', 'Decreasing', 'Unknown')",
            name="ck_population_trend",
        ),
    )

    # The primary key IS the foreign key: a species can have at most one profile
    species_id: Mapped[int] = mapped_column(ForeignKey("species.id"), primary_key=True)
    species: Mapped["Species"] = relationship(back_populates="conservation")

    population_trend: Mapped[str] = mapped_column(String(10), index=True)
    trend_source: Mapped[str] = mapped_column(String(120))      # who reported the trend
    trend_source_url: Mapped[str] = mapped_column(String(300))  # where to check it

    # Lists stored as text separated by "|": simple, and enough for a few short items.
    # (A big app would use separate tables; see the Day 7 notes.)
    threats_text: Mapped[str] = mapped_column(Text)
    actions_text: Mapped[str] = mapped_column(Text)

    @property
    def threats(self) -> list[str]:
        return [t for t in self.threats_text.split("|") if t]

    @property
    def actions(self) -> list[str]:
        return [a for a in self.actions_text.split("|") if a]

    def to_dict(self):
        return {
            "populationTrend": self.population_trend,
            "trendSource": self.trend_source,
            "trendSourceUrl": self.trend_source_url,
            "threats": self.threats,
            "actions": self.actions,
        }

    def __repr__(self):
        return f"<ConservationProfile species={self.species_id} {self.population_trend}>"