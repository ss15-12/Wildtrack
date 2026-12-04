"""
DEMONSTRATION sighting figures, used until real sightings are stored in the
database (Day 8). These numbers are invented and are labelled as demo data
wherever they appear.
"""

DEMO_SIGHTINGS_BY_REGION = [
    {"label": "Asia", "count": 64},
    {"label": "Africa", "count": 48},
    {"label": "North America", "count": 41},
    {"label": "Oceania", "count": 33},
    {"label": "Europe", "count": 22},
    {"label": "South America", "count": 18},
    {"label": "Global oceans", "count": 16},
    {"label": "Arctic", "count": 5},
    {"label": "Antarctic", "count": 3},
]

DEMO_TOP_RECORDED_SPECIES = [
    {"label": "Koala", "count": 21},
    {"label": "Bald eagle", "count": 18},
    {"label": "Grey wolf", "count": 16},
    {"label": "Green sea turtle", "count": 14},
    {"label": "Platypus", "count": 12},
    {"label": "Snowy owl", "count": 11},
    {"label": "Monarch butterfly", "count": 10},
    {"label": "Atlantic puffin", "count": 9},
]

DEMO_TOTAL_SIGHTINGS = sum(item["count"] for item in DEMO_SIGHTINGS_BY_REGION)  # 250