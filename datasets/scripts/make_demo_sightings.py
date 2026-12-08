"""
Generate DEMONSTRATION wildlife sightings for WildTrack.

These are NOT real observations. Each species gets a few records at broad, well-known
areas where it lives (e.g. "Leuser Ecosystem, Sumatra"), on random dates and with random
animal counts. The backend then generalises every coordinate further before storing it.

Run from the project root (wildtrack/):
    python datasets/scripts/make_demo_sightings.py

Output: datasets/demo/demo_sightings.csv. The same seed always gives the same file.
"""
import csv
import random
from datetime import date, timedelta
from pathlib import Path

OUTPUT = Path(__file__).resolve().parents[1] / "demo" / "demo_sightings.csv"
SEED = 2026                                  # fixed, so everyone gets identical demo data
FIRST_DAY, LAST_DAY = date(2024, 1, 1), date(2026, 11, 30)

# species_id: (min animals, max animals, [(area name, region, latitude, longitude), ...])
# Coordinates are approximate centres of large, publicly known areas, not real sighting spots.
SAMPLE_AREAS = {
    1: (1, 3, [("Leuser Ecosystem, Sumatra", "Asia", 3.8, 97.3)]),
    2: (1, 2, [("Upper Gulf of California", "North America", 31.0, -114.5)]),
    3: (1, 2, [("Ladakh, Indian Himalaya", "Asia", 34.0, 77.5), ("Altai Mountains, Mongolia", "Asia", 48.5, 89.5)]),
    4: (1, 2, [("Wolong area, Sichuan", "Asia", 31.0, 103.3), ("Qinling Mountains, Shaanxi", "Asia", 33.7, 107.8)]),
    5: (2, 12, [("Minkébé region, Gabon", "Africa", 1.7, 12.8), ("Sangha region, Republic of the Congo", "Africa", 2.4, 16.4)]),
    6: (3, 40, [("Okavango Delta, Botswana", "Africa", -19.3, 22.9), ("Amboseli region, Kenya", "Africa", -2.6, 37.3)]),
    7: (1, 3, [("Sundarbans, Bangladesh–India", "Asia", 21.9, 89.2), ("Terai Arc, northern India", "Asia", 29.5, 78.8)]),
    8: (1, 2, [("Ujung Kulon peninsula, Java", "Asia", -6.8, 105.4)]),
    9: (1, 4, [("Hudson Bay coast, Manitoba", "Arctic", 58.8, -94.2), ("Svalbard archipelago", "Arctic", 78.2, 15.6)]),
    10: (1, 2, [("Eastern Himalaya, Darjeeling region", "Asia", 27.1, 88.0)]),
    11: (1, 3, [("Port Stephens, New South Wales", "Oceania", -32.7, 152.1), ("Kangaroo Island, South Australia", "Oceania", -35.8, 137.2)]),
    12: (1, 5, [("Maasai Mara, Kenya", "Africa", -1.5, 35.1), ("Central Namibia", "Africa", -22.0, 17.0)]),
    13: (2, 15, [("Bwindi region, Uganda", "Africa", -1.0, 29.7), ("Virunga Mountains, Rwanda", "Africa", -1.5, 29.5)]),
    14: (1, 9, [("Yellowstone region, Wyoming", "North America", 44.6, -110.5), ("Apennine Mountains, Italy", "Europe", 41.8, 13.8)]),
    15: (1, 2, [("Eungella region, Queensland", "Oceania", -21.1, 148.5), ("Central Highlands, Tasmania", "Oceania", -41.8, 146.5)]),
    16: (1, 2, [("Southern islands, New Zealand", "Oceania", -46.8, 167.6)]),
    17: (1, 2, [("Mount Apo region, Mindanao", "Asia", 7.0, 125.3)]),
    18: (1, 6, [("Grand Canyon region, Arizona", "North America", 36.1, -112.1), ("Big Sur coast, California", "North America", 36.3, -121.8)]),
    19: (1, 3, [("North Slope, Alaska", "Arctic", 71.3, -156.8)]),
    20: (1, 30, [("Chilkat Valley, Alaska", "North America", 59.4, -135.9), ("Chesapeake Bay, Maryland", "North America", 38.6, -76.4)]),
    21: (20, 400, [("Weddell Sea coast, Antarctica", "Antarctic", -64.5, -57.4)]),
    22: (10, 300, [("Pembrokeshire islands, Wales", "Europe", 51.7, -5.3), ("Westman Islands, Iceland", "Europe", 63.4, -20.3)]),
    23: (2, 20, [("Aransas coast, Texas", "North America", 28.2, -96.8), ("Wood Buffalo region, Alberta", "North America", 59.5, -113.5)]),
    24: (1, 2, [("Great Barrier Reef, Queensland", "Global oceans", -18.3, 147.7), ("Southern Caribbean", "Global oceans", 12.2, -68.3)]),
    25: (1, 4, [("North coast of Trinidad", "Global oceans", 10.8, -61.0)]),
    26: (1, 3, [("Komodo region, Lesser Sunda Islands", "Asia", -8.6, 119.5)]),
    27: (2, 10, [("Chambal River, central India", "Asia", 26.7, 78.6), ("Chitwan region, Nepal", "Asia", 27.5, 84.3)]),
    28: (1, 6, [("Caribbean coast of Costa Rica", "Global oceans", 10.5, -83.5), ("Northern Great Barrier Reef", "Global oceans", -11.6, 144.0)]),
    29: (1, 3, [("Xochimilco canals, Mexico City", "North America", 19.3, -99.1)]),
    30: (1, 2, [("Wuling Mountains, Hunan", "Asia", 29.3, 110.4)]),
    31: (1, 6, [("Pacific lowlands, Colombia", "South America", 2.8, -77.6)]),
    32: (1, 12, [("Lake Erie marshes, Ohio", "North America", 41.5, -82.9)]),
    33: (1, 5, [("Ningaloo coast, Western Australia", "Global oceans", -22.6, 113.6), ("Sorsogon waters, Philippines", "Global oceans", 12.9, 123.6)]),
    34: (1, 3, [("Guadalupe Island waters, Mexico", "Global oceans", 29.0, -118.3), ("Spencer Gulf, South Australia", "Global oceans", -35.3, 136.1)]),
    35: (5, 60, [("Great Australian Bight", "Global oceans", -34.0, 133.0)]),
    36: (1, 3, [("Lower Danube, Romania", "Europe", 45.2, 29.5), ("Volga Delta, Russia", "Europe", 46.0, 48.0)]),
    37: (1, 20, [("Florida Keys", "North America", 24.7, -81.0)]),
    38: (1, 4, [("Great Barrier Reef, Queensland", "Oceania", -16.8, 146.2)]),
    39: (1, 5, [("Lord Howe Island group", "Oceania", -31.7, 159.2)]),
    40: (20, 5000, [("Michoacán highlands, Mexico", "North America", 19.6, -100.3), ("Central California coast", "North America", 35.1, -120.6)]),
}


def random_date(rng: random.Random) -> date:
    return FIRST_DAY + timedelta(days=rng.randint(0, (LAST_DAY - FIRST_DAY).days))


def main() -> None:
    rng = random.Random(SEED)
    rows = []
    for species_id, (low, high, areas) in SAMPLE_AREAS.items():
        for _ in range(rng.randint(2, 5)):                # 2–5 demo records per species
            name, region, lat, lon = rng.choice(areas)
            rows.append({
                "species_id": species_id,
                "observed_on": random_date(rng).isoformat(),
                "location_name": name,
                "region": region,
                "latitude": lat,
                "longitude": lon,
                "animal_count": rng.randint(low, high),
                "description": "Demonstration record generated for the WildTrack prototype. Not a real observation.",
            })
    rows.sort(key=lambda r: r["observed_on"])

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with open(OUTPUT, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    print(f"Wrote {len(rows)} demo sightings to {OUTPUT}")


if __name__ == "__main__":
    main()