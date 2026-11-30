"""Vérification des lieux via Google Places API (New) : Text Search puis
Place Details, avec masques de champs pour rester dans le niveau gratuit
de la Maps Demo Key.
"""

import os
from typing import Optional, TypedDict

import requests

PLACES_API_KEY = os.environ.get("GOOGLE_PLACES_KEY", "")
TEXT_SEARCH_URL = "https://places.googleapis.com/v1/places:searchText"
DETAILS_URL = "https://places.googleapis.com/v1/places/{place_id}"

TEXT_SEARCH_FIELD_MASK = "places.id,places.displayName,places.location,places.formattedAddress"
DETAILS_FIELD_MASK = "id,displayName,location,formattedAddress,regularOpeningHours,businessStatus"


class QuotaExceededError(RuntimeError):
    """Limite quotidienne de la Maps Demo Key atteinte : le job doit attendre le lendemain, pas échouer."""


class PlaceMatch(TypedDict, total=False):
    google_place_id: str
    name: str
    lat: float
    lng: float
    address_local: str
    opening_hours: Optional[str]
    business_status: Optional[str]


def _check_response(response: requests.Response, context: str) -> None:
    if response.status_code == 429 or (response.status_code == 403 and "RESOURCE_EXHAUSTED" in response.text):
        raise QuotaExceededError(f"{context} : quota Google Places atteint (HTTP {response.status_code})")
    if not response.ok:
        raise RuntimeError(f"{context} : HTTP {response.status_code} — {response.text}")


def search_place(name: str, city: str) -> Optional[PlaceMatch]:
    """Text Search : cherche un lieu par nom + ville. Renvoie le meilleur résultat, ou None."""
    response = requests.post(
        TEXT_SEARCH_URL,
        headers={
            "Content-Type": "application/json",
            "X-Goog-Api-Key": PLACES_API_KEY,
            "X-Goog-FieldMask": TEXT_SEARCH_FIELD_MASK,
        },
        json={"textQuery": f"{name}, {city}"},
        timeout=15,
    )
    _check_response(response, "Text Search")
    found = response.json().get("places", [])
    if not found:
        return None
    best = found[0]
    return {
        "google_place_id": best["id"],
        "name": best.get("displayName", {}).get("text", name),
        "lat": best["location"]["latitude"],
        "lng": best["location"]["longitude"],
        "address_local": best.get("formattedAddress", ""),
    }


def get_place_details(google_place_id: str) -> PlaceMatch:
    """Place Details : adresse locale, horaires, statut du commerce."""
    response = requests.get(
        DETAILS_URL.format(place_id=google_place_id),
        headers={
            "X-Goog-Api-Key": PLACES_API_KEY,
            "X-Goog-FieldMask": DETAILS_FIELD_MASK,
        },
        timeout=15,
    )
    _check_response(response, "Place Details")
    data = response.json()
    hours = data.get("regularOpeningHours", {})
    return {
        "google_place_id": data["id"],
        "name": data.get("displayName", {}).get("text", ""),
        "lat": data["location"]["latitude"],
        "lng": data["location"]["longitude"],
        "address_local": data.get("formattedAddress", ""),
        "opening_hours": "; ".join(hours.get("weekdayDescriptions", [])) or None,
        "business_status": data.get("businessStatus"),
    }
