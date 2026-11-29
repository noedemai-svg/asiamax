import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from geo import gcj02_to_wgs84, wgs84_to_gcj02  # noqa: E402


def distance_m(lat1, lng1, lat2, lng2):
    r = 6371000
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def test_point_outside_china_is_unchanged():
    # Tour Eiffel : hors de Chine, aucune conversion à appliquer.
    lat, lng = 48.8584, 2.2945
    assert wgs84_to_gcj02(lat, lng) == (lat, lng)
    assert gcj02_to_wgs84(lat, lng) == (lat, lng)


def test_point_in_china_shifts_by_a_plausible_amount():
    # Pékin, Cité interdite : le décalage GCJ-02 fait typiquement 0 à ~700 m.
    lat, lng = 39.9163, 116.3972
    gcj_lat, gcj_lng = wgs84_to_gcj02(lat, lng)
    shift = distance_m(lat, lng, gcj_lat, gcj_lng)
    assert 50 < shift < 700


def test_round_trip_is_close_to_original():
    lat, lng = 31.2304, 121.4737  # Shanghai
    gcj_lat, gcj_lng = wgs84_to_gcj02(lat, lng)
    back_lat, back_lng = gcj02_to_wgs84(gcj_lat, gcj_lng)
    assert distance_m(lat, lng, back_lat, back_lng) < 5
