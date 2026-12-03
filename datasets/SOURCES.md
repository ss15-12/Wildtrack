# WildTrack datasets: sources and citations

## `processed/species.csv` (40 species)

| Column | Meaning | Source |
|---|---|---|
| `id` | Row identifier (1–40) | Assigned by WildTrack |
| `common_name` | English common name | Common usage |
| `scientific_name` | Accepted scientific name | IUCN Red List checklist on GBIF |
| `category` | Animal group: Mammal, Bird, Reptile, Amphibian, Fish, Invertebrate | Assigned by WildTrack |
| `iucn_status` | IUCN Red List category code (CR, EN, VU, NT, LC) | IUCN Red List, via GBIF |
| `region` | Simplified main region | Assigned by WildTrack (simplification) |
| `habitat` | One of 8 simplified primary habitats | Assigned by WildTrack (simplification) |
| `diet` | Simplified diet type | Assigned by WildTrack (simplification) |
| `summary` | One-sentence description | Written by WildTrack in its own words |

**Status retrieval:** each species was looked up on 3 December 2026 in the GBIF copy of the
IUCN Red List checklist (GBIF dataset key `19491596-35ae-4a91-9a98-85cf505f1bd3`), using
the GBIF species search API.

**Selection:** species were hand-picked to illustrate conservation issues across six animal
groups. Threatened species are deliberately over-represented, so the proportions in this
file do **not** describe wildlife as a whole.

**Not yet included:** population trend direction and population estimates. These will be
added only from published IUCN assessments.

**Missing values:** none in this version.

### Citation
IUCN. *The IUCN Red List of Threatened Species.* https://www.iucnredlist.org.
Accessed via GBIF (https://www.gbif.org), 3 December 2026.

IUCN Red List data may be used for non-commercial purposes only.

## Demonstration data

Sighting counts used by the dashboard are **invented for demonstration**. They are not real
observations, and are labelled "Demo data" wherever they appear.