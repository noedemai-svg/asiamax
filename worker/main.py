"""Orchestre un job de la file (déclenché par repository_dispatch).

Pipeline (cahier des charges) :
1. fetch.py   : légende, tag de lieu, médias
2. extract.py : un seul appel IA -> liste de lieux
3. places.py  : vérifie chaque lieu sur Google Places
4. dedupe.py  : anti-doublon
5. media.py   : image au bon moment, compression, upload
6. écriture en base (Realtime prévient les deux téléphones)

shortcut: un seul essai pour l'instant (hors quota Google Places, voir
plus bas) ; en cas d'échec le job passe direct en "to_check" avec la
raison, sans les "3 essais espacés" prévus au cahier des charges (à
ajouter via `next_attempt_at` + un déclenchement planifié).
"""

import os
import sys
import tempfile
from datetime import datetime, timedelta, timezone
from typing import Optional

from dotenv import load_dotenv

# Avant les imports des autres modules du worker : plusieurs lisent leur clé
# d'API dès l'import (ex. places.PLACES_API_KEY), il faut que .env soit déjà
# chargé. N'a aucun effet en CI (pas de .env commité, voir .gitignore).
load_dotenv()

import requests  # noqa: E402

import dedupe  # noqa: E402
import extract  # noqa: E402
import fetch  # noqa: E402
import media  # noqa: E402
import places  # noqa: E402
from errors import QuotaExceededError, TemporaryUnavailableError  # noqa: E402

MAX_PHOTOS_PER_PLACE = 3  # cahier des charges : "2 à 3 images du réel... au maximum par lieu"


def select_moments(primary, extra: list, max_count: int = MAX_PHOTOS_PER_PLACE) -> list:
    """Jusqu'à max_count moments (timestamp_s ou slide_index) pour un lieu,
    le principal d'abord, sans doublon."""
    seen: set = set()
    moments = [primary, *extra]
    moments = [m for m in moments if m is not None and not (m in seen or seen.add(m))]
    return moments[:max_count]


SUPABASE_URL = os.environ["SUPABASE_URL"]
SUPABASE_SERVICE_ROLE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
HEADERS = {
    "apikey": SUPABASE_SERVICE_ROLE_KEY,
    "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
    "Content-Type": "application/json",
}


def _rest(method: str, path: str, **kwargs):
    headers = {**HEADERS, **kwargs.pop("headers", {})}
    response = requests.request(method, f"{SUPABASE_URL}/rest/v1/{path}", headers=headers, timeout=30, **kwargs)
    if not response.ok:
        raise RuntimeError(f"Supabase {method} {path} : HTTP {response.status_code} — {response.text}")
    return response.json() if response.content else None


def _fail_job(job_id: str, reason: str) -> None:
    _rest("PATCH", f"import_job?id=eq.{job_id}", json={"status": "to_check", "failure_reason": reason})


def _postpone_job(job_id: str, reason: str, retry_after_s: Optional[float] = None) -> None:
    # Si l'API donne un vrai délai (Gemini), on l'utilise (+5 min de marge)
    # plutôt que d'attendre 24h à l'aveugle alors que le quota revient plus tôt.
    delay = timedelta(seconds=retry_after_s + 300) if retry_after_s else timedelta(days=1)
    next_attempt = (datetime.now(timezone.utc) + delay).isoformat()
    _rest(
        "PATCH",
        f"import_job?id=eq.{job_id}",
        json={"status": "pending", "failure_reason": reason, "next_attempt_at": next_attempt},
    )


def run(job_id: str, url: str) -> None:
    from urllib.parse import quote

    zones = _rest("GET", "zone?select=id,name_en,country_code")
    existing_places = _rest(
        "GET", "place?select=id,google_place_id,lat,lng,name_en,name_local,name_transcription"
    )

    # Même canonical_url -> rien n'est recréé (règle du cahier des charges) :
    # utile si ce job est relancé à la main pour une URL déjà traitée.
    existing_source = _rest("GET", f"source?select=id&canonical_url=eq.{quote(url, safe='')}")

    with tempfile.TemporaryDirectory() as workdir:
        fetched = fetch.fetch(url, workdir)
        extracted = extract.extract_places(fetched["media_paths"], fetched["caption"], fetched["location_tag"])

        if not extracted:
            _fail_job(job_id, "Aucun lieu identifié par l'IA dans ce réel")
            return

        return_headers = {**HEADERS, "Prefer": "return=representation"}
        if existing_source:
            source = existing_source[0]
        else:
            source = _rest(
                "POST",
                "source",
                json={
                    "platform": fetched["platform"],
                    "format": "video" if len(fetched["media_paths"]) == 1 else "carousel",
                    "canonical_url": url,
                    "creator": fetched["creator"],
                    "published_at": fetched["published_at"],
                    "caption": fetched["caption"],
                    "transcript": fetched["caption"],
                },
                headers=return_headers,
            )[0]

        for item in extracted:
            zone = next((z for z in zones if z["name_en"].lower() == item["country"].lower()), None)
            match = places.search_place(item["name_en"], item["city"])

            lat = lng = None
            google_place_id = None
            address_local = opening_hours = business_status = None
            to_confirm = False
            review_status = "ok"

            if match:
                details = places.get_place_details(match["google_place_id"])
                lat, lng = details["lat"], details["lng"]
                google_place_id = details["google_place_id"]
                address_local = details["address_local"]
                opening_hours = details["opening_hours"]
                business_status = details["business_status"]
                if details["name"].strip().lower() != item["name_en"].strip().lower():
                    to_confirm = True
            else:
                review_status = "to_check"

            if zone is None:
                zone = next((z for z in zones if z["name_en"] == "Unknown"), zones[0])

            duplicate, match_type = dedupe.find_duplicate(
                {
                    "google_place_id": google_place_id,
                    "lat": lat,
                    "lng": lng,
                    "name_en": item["name_en"],
                    "name_local": item.get("name_local"),
                    "name_transcription": item.get("name_transcription"),
                },
                existing_places,
            )

            if duplicate and match_type == "google_id":
                place_id = duplicate["id"]
            else:
                if duplicate and match_type == "proposed":
                    review_status = "to_review"
                place_row = _rest(
                    "POST",
                    "place",
                    json={
                        "zone_id": zone["id"],
                        "category": item["category"],
                        "kind": item["kind"],
                        "name_en": item["name_en"],
                        "name_local": item.get("name_local"),
                        "name_transcription": item.get("name_transcription"),
                        "lat": lat,
                        "lng": lng,
                        "position_precision": "exact" if lat is not None else None,
                        "google_place_id": google_place_id,
                        "business_status": business_status,
                        "address_local": address_local,
                        "opening_hours": opening_hours,
                        "price_min": item.get("price_min"),
                        "price_max": item.get("price_max"),
                        "currency": item.get("currency"),
                        "extra_transport": item.get("extra_transport"),
                        "summary": item.get("summary"),
                        "tips": item.get("tips"),
                        "dishes_to_order": item.get("dishes_to_order"),
                        "to_confirm": to_confirm,
                        "review_status": review_status,
                    },
                    headers=return_headers,
                )[0]
                place_id = place_row["id"]
                existing_places.append(
                    {
                        "id": place_id,
                        "google_place_id": google_place_id,
                        "lat": lat,
                        "lng": lng,
                        "name_en": item["name_en"],
                        "name_local": item.get("name_local"),
                        "name_transcription": item.get("name_transcription"),
                    }
                )

            # unique (source_id, place_id) : ce même réel a déjà pu être traité
            # pour ce lieu (relance manuelle d'un job déjà fait).
            already_linked = _rest(
                "GET",
                f"source_place?select=id&source_id=eq.{source['id']}&place_id=eq.{place_id}",
            )
            if not already_linked:
                _rest(
                    "POST",
                    "source_place",
                    json={
                        "source_id": source["id"],
                        "place_id": place_id,
                        "rank": item.get("rank"),
                        "timestamp_s": item.get("timestamp_s"),
                        "slide_index": item.get("slide_index"),
                        "creator_opinion": item.get("creator_opinion"),
                    },
                )

            if already_linked:
                continue  # réel déjà traité pour ce lieu : pas de nouvelle image en double

            is_video = len(fetched["media_paths"]) == 1 and fetched["media_paths"][0].endswith(".mp4")

            if is_video:
                moments = select_moments(item.get("timestamp_s"), item.get("extra_timestamps_s", []))
                if not moments:
                    # Gemini a parfois oublié timestamp_s malgré la consigne : plutôt
                    # que 0 image, on prend le milieu de la vidéo (probablement du
                    # vrai contenu, pas un écran de titre).
                    try:
                        duration = media.video_duration_s(fetched["media_paths"][0])
                        if duration > 0:
                            moments = [duration / 2]
                    except Exception as exc:
                        print(f"Repli image impossible pour {item['name_en']} : {exc}", file=sys.stderr)
            else:
                moments = select_moments(item.get("slide_index"), item.get("extra_slide_indices", []))

            for moment in moments:
                try:
                    if is_video:
                        frame_path = media.extract_frame(fetched["media_paths"][0], moment, workdir)
                    else:
                        frame_path = media.compress_image(fetched["media_paths"][moment], workdir)
                    storage_path = media.upload_image(frame_path, place_id)
                    _rest(
                        "POST",
                        "media",
                        json={"place_id": place_id, "type": "reel_frame", "storage_path": storage_path},
                    )
                except Exception as exc:  # une image manquée ne doit pas faire échouer tout le job
                    print(f"Image non récupérée pour {item['name_en']} (moment {moment}) : {exc}", file=sys.stderr)

    _rest("PATCH", f"import_job?id=eq.{job_id}", json={"status": "done", "failure_reason": None})


def process_job(job_id: str, url: str) -> None:
    """Partagé par le déclenchement direct (ci-dessous) et par
    retry_pending.py (relance planifiée des jobs reportés pour quota)."""
    try:
        run(job_id, url)
    except (QuotaExceededError, TemporaryUnavailableError) as exc:
        print(f"Reporté (quota ou panne passagère) : {exc}", file=sys.stderr)
        _postpone_job(job_id, str(exc), exc.retry_after_s)
    except Exception as exc:
        print(f"Échec du job : {exc}", file=sys.stderr)
        _fail_job(job_id, str(exc))
        raise


if __name__ == "__main__":
    process_job(os.environ["JOB_ID"], os.environ["JOB_URL"])
