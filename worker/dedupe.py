"""Règles anti-doublon (cahier des charges, section "Règles métier") :

1. même google_place_id -> fusion automatique ;
2. pas de match Google, même nom (anglais, local ou transcription) à moins
   de 150 m -> fusion PROPOSÉE, jamais automatique ;
3. sinon -> nouvelle fiche.

(Le cas "même canonical_url" est géré en amont, au niveau de la source,
par la Edge Function `share` : rien n'est recréé, on ajoute juste
"aussi partagé par".)
"""

import math
from typing import Literal, Optional, TypedDict

PROPOSED_MERGE_RADIUS_M = 150


class Candidate(TypedDict, total=False):
    google_place_id: Optional[str]
    lat: Optional[float]
    lng: Optional[float]
    name_en: Optional[str]
    name_local: Optional[str]
    name_transcription: Optional[str]


class ExistingPlace(Candidate):
    id: str


MatchType = Literal["google_id", "proposed"]


def _haversine_m(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371000
    p1, p2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lng2 - lng1)
    a = math.sin(d_phi / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(d_lambda / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def _names(place: Candidate) -> set[str]:
    return {
        name.strip().lower()
        for name in (place.get("name_en"), place.get("name_local"), place.get("name_transcription"))
        if name
    }


def find_duplicate(
    candidate: Candidate, existing_places: list[ExistingPlace]
) -> tuple[Optional[ExistingPlace], Optional[MatchType]]:
    google_place_id = candidate.get("google_place_id")
    if google_place_id:
        for place in existing_places:
            if place.get("google_place_id") == google_place_id:
                return place, "google_id"

    candidate_names = _names(candidate)
    if not candidate_names or candidate.get("lat") is None or candidate.get("lng") is None:
        return None, None

    for place in existing_places:
        if place.get("lat") is None or place.get("lng") is None:
            continue
        if not (candidate_names & _names(place)):
            continue
        distance = _haversine_m(candidate["lat"], candidate["lng"], place["lat"], place["lng"])
        if distance <= PROPOSED_MERGE_RADIUS_M:
            return place, "proposed"

    return None, None
