"""Récupère légende, tag de lieu, date, créateur et médias (vidéo, ou une
image par diapositive d'un carrousel) d'un réel Instagram ou TikTok.

Chaque acteur Apify a son propre schéma d'input, vérifié sur
apify.com/apify/<acteur>/input-schema le 30/11/2026 :
- instagram-reel-scraper attend `username` (liste, accepte une URL de reel
  directement) et un `resultsLimit` optionnel ;
- instagram-scraper (posts/carrousels) attend `directUrls` (liste),
  `resultsType: "posts"` et `resultsLimit`.
shortcut: vérifie ces schémas avant un vrai import si Apify a changé
l'acteur depuis ; les noms de champs de sortie aussi (carouselImages est
une liste de chaînes, pas une liste d'objets).
"""

import json
import os
import subprocess
from typing import Optional, TypedDict
from urllib.parse import urlparse

import requests

APIFY_TOKEN = os.environ.get("APIFY_TOKEN", "")
# Dans l'URL de l'API Apify, l'identifiant d'un acteur s'écrit avec un ~
# (pas un /) entre le propriétaire et le nom : owner~actor-name.
APIFY_REEL_ACTOR = "apify~instagram-reel-scraper"
APIFY_GENERAL_ACTOR = "apify~instagram-scraper"  # posts et carrousels
APIFY_RUN_SYNC_URL = "https://api.apify.com/v2/acts/{actor}/run-sync-get-dataset-items"


class FetchedMedia(TypedDict):
    platform: str
    caption: str
    location_tag: Optional[str]
    creator: Optional[str]
    published_at: Optional[str]
    media_paths: list[str]


def fetch(url: str, workdir: str) -> FetchedMedia:
    if "instagram.com" in urlparse(url).netloc:
        return _fetch_instagram(url, workdir)
    return _fetch_tiktok(url, workdir)


def _fetch_instagram(url: str, workdir: str) -> FetchedMedia:
    is_reel = "/reel" in urlparse(url).path
    actor = APIFY_REEL_ACTOR if is_reel else APIFY_GENERAL_ACTOR
    body = (
        {"username": [url], "resultsLimit": 1}
        if is_reel
        else {"directUrls": [url], "resultsType": "posts", "resultsLimit": 1}
    )

    response = requests.post(
        APIFY_RUN_SYNC_URL.format(actor=actor),
        params={"token": APIFY_TOKEN},
        json=body,
        timeout=120,
    )
    if not response.ok:
        raise RuntimeError(f"Apify ({actor}) : HTTP {response.status_code} — {response.text}")
    items = response.json()
    if not items:
        raise RuntimeError("Apify n'a rien renvoyé pour ce lien")
    item = items[0]

    media_paths: list[str] = []
    video_url = item.get("videoUrl")
    carousel_images = item.get("carouselImages") or []
    if video_url:
        media_paths.append(_download(video_url, workdir, "reel.mp4"))
    elif carousel_images:
        for i, image_url in enumerate(carousel_images):
            media_paths.append(_download(image_url, workdir, f"slide_{i}.jpg"))
    else:
        for i, image_url in enumerate(item.get("images", [])):
            media_paths.append(_download(image_url, workdir, f"slide_{i}.jpg"))

    return {
        "platform": "instagram",
        "caption": item.get("caption") or "",
        "location_tag": item.get("locationName") or None,
        "creator": item.get("ownerUsername"),
        "published_at": item.get("timestamp"),
        "media_paths": media_paths,
    }


def _run_yt_dlp(args: list[str]) -> subprocess.CompletedProcess:
    result = subprocess.run(["yt-dlp", *args], capture_output=True, text=True)
    if result.returncode != 0:
        raise RuntimeError(f"yt-dlp a échoué : {result.stderr}")
    return result


def _fetch_tiktok(url: str, workdir: str) -> FetchedMedia:
    output_path = os.path.join(workdir, "reel.mp4")
    _run_yt_dlp(["-o", output_path, url])
    info = _run_yt_dlp(["--dump-json", url])
    meta = json.loads(info.stdout)
    return {
        "platform": "tiktok",
        "caption": meta.get("description") or "",
        "location_tag": None,
        "creator": meta.get("uploader"),
        "published_at": meta.get("upload_date"),
        "media_paths": [output_path],
    }


def _download(url: str, workdir: str, filename: str) -> str:
    path = os.path.join(workdir, filename)
    response = requests.get(url, timeout=60)
    response.raise_for_status()
    with open(path, "wb") as f:
        f.write(response.content)
    return path
