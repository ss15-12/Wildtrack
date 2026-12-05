from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.extensions import db


class Habitat(db.Model):
    """A simplified primary habitat type, e.g. 'Tropical forest'."""

    __tablename__ = "habitats"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(60), unique=True)

    # One habitat has many species. back_populates links this to Species.habitat.
    species: Mapped[list["Species"]] = relationship(back_populates="habitat")

    def to_dict(self):
        return {"id": self.id, "name": self.name, "speciesCount": len(self.species)}

    def __repr__(self):  # how the object prints while debugging
        return f"<Habitat {self.id} {self.name}>"