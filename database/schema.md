# WildTrack database schema

SQLite database: `database/wildtrack.db` (git-ignored). It is created and filled
automatically from `datasets/processed/species.csv` the first time the backend starts.
Rebuild it at any time from `backend/` with:

```
flask --app run seed-db --reset
```

## Entity-relationship diagram

```mermaid
erDiagram
    HABITATS ||--o{ SPECIES : "is primary habitat of"
    SPECIES ||--o{ SIGHTINGS : "is observed in"
    HABITATS |o--o{ SIGHTINGS : "is recorded in"

    HABITATS {
        int id PK
        string name UK "e.g. Tropical forest"
    }
    SPECIES {
        int id PK "kept from species.csv"
        string common_name
        string scientific_name UK
        string category "Mammal, Bird, ..."
        string iucn_status "CR, EN, VU, NT, LC, ..."
        string region
        string diet
        text summary
        int habitat_id FK
        string search_text "accent-free names, for search"
    }
    SIGHTINGS {
        int id PK
        int species_id FK
        date observed_on
        string location_name
        float latitude "generalised"
        float longitude "generalised"
        string region
        int habitat_id FK "optional"
        int animal_count ">= 1"
        text description "optional"
        string image_url "optional"
        string source "demo | gbif | user"
        string status "pending | approved | rejected"
        datetime created_at "UTC"
    }
```

## Tables

| Table | Rows | Filled by |
|---|---|---|
| `habitats` | 8 | Seed: distinct `habitat` values in species.csv |
| `species` | 40 | Seed: species.csv |
| `sightings` | 0 | Day 8 sightings form (user), Day 10 GBIF import (gbif) |

## Integrity rules enforced by the database

- Foreign keys are switched on for every SQLite connection (`PRAGMA foreign_keys = ON`).
- `species.scientific_name` and `habitats.name` are unique.
- `sightings` CHECK constraints: `animal_count >= 1`, latitude between -90 and 90,
  longitude between -180 and 180, `source` and `status` limited to the listed values.