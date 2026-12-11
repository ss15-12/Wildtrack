# GBIF cleaning report

Download: GBIF.org (2026-12-10) GBIF Occurrence Download https://doi.org/10.15468/dl.eczjd2

| Step | Why | Removed | Remaining |
|---|---|---:|---:|
| Downloaded | Records in the GBIF download | 0 | 411,610 |
| Absence records | Records saying the species was NOT found | 0 | 411,610 |
| Missing coordinates or year | Can't be placed on a map or a timeline | 0 | 411,610 |
| Impossible coordinates | Outside the globe, or exactly 0,0 (a common data-entry default) | 0 | 411,610 |
| Imprecise locations | Location only known to within more than 10 km | 33,991 | 377,619 |
| Outside the year range | Not between 2016 and 2025 | 0 | 377,619 |
| Fossils and captive animals | Fossil specimens and living specimens (zoos, aquariums) aren't wild sightings | 0 | 377,619 |
| Other species | Records matched to a species outside the WildTrack list | 0 | 377,619 |
| Duplicates | Same species, place and date: usually one sighting shared by several databases | 146,901 | 230,718 |

Coordinates in the cleaned file are generalised: nearest 0.5° for threatened species, 0.1° for others.
