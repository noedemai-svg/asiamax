import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from main import select_moments  # noqa: E402


def test_primary_only():
    assert select_moments(5.0, []) == [5.0]


def test_primary_plus_extras_in_order():
    assert select_moments(5.0, [12.0, 20.0]) == [5.0, 12.0, 20.0]


def test_caps_at_three_total():
    assert select_moments(5.0, [12.0, 20.0, 30.0]) == [5.0, 12.0, 20.0]


def test_drops_duplicate_of_primary():
    assert select_moments(5.0, [5.0, 12.0]) == [5.0, 12.0]


def test_no_primary_still_uses_extras():
    assert select_moments(None, [12.0, 20.0]) == [12.0, 20.0]


def test_nothing_at_all():
    assert select_moments(None, []) == []
