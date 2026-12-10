"""Lets the tests in tests/ import analyse.py and gbif_download.py from this folder."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))