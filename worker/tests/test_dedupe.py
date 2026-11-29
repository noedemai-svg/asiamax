import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from dedupe import find_duplicate  # noqa: E402

EXISTING = [
    {
        "id": "a",
        "google_place_id": "ChIJ123",
        "lat": 31.2304,
        "lng": 121.4737,
        "name_en": "Yu Garden",
        "name_local": "豫园",
        "name_transcription": "Yùyuán",
    },
    {
        "id": "b",
        "google_place_id": None,
        "lat": 39.9163,
        "lng": 116.3972,
        "name_en": "Hidden Noodle Shop",
        "name_local": None,
        "name_transcription": None,
    },
]


def test_same_google_place_id_merges_automatically():
    candidate = {"google_place_id": "ChIJ123", "lat": 0, "lng": 0, "name_en": "Different name entirely"}
    place, match_type = find_duplicate(candidate, EXISTING)
    assert place["id"] == "a"
    assert match_type == "google_id"


def test_same_name_close_by_proposes_merge():
    candidate = {
        "google_place_id": None,
        "lat": 39.9164,  # ~15 m de "b"
        "lng": 116.3973,
        "name_en": "Hidden Noodle Shop",
    }
    place, match_type = find_duplicate(candidate, EXISTING)
    assert place["id"] == "b"
    assert match_type == "proposed"


def test_same_name_far_away_is_not_a_duplicate():
    candidate = {
        "google_place_id": None,
        "lat": 22.3193,  # Hong Kong, loin de "b" (Pékin)
        "lng": 114.1694,
        "name_en": "Hidden Noodle Shop",
    }
    place, match_type = find_duplicate(candidate, EXISTING)
    assert place is None and match_type is None


def test_different_place_is_new():
    candidate = {"google_place_id": None, "lat": 13.75, "lng": 100.5, "name_en": "Brand New Place"}
    place, match_type = find_duplicate(candidate, EXISTING)
    assert place is None and match_type is None
