"""Récupère légende, tag de lieu, date, créateur et médias (vidéo, ou une
image par diapositive d'un carrousel) d'un réel Instagram ou TikTok.

shortcut: les noms de champs renvoyés par les acteurs Apify sont ceux
documentés au moment de l'écriture ; vérifie-les sur un run de test dans la
console Apify avant le premier import réel (ils peuvent changer selon la
version de l'acteur), notamment la forme exacte d'un carrousel (sidecar).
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


def _instagram_actor_for(url: str) -> str:
    path = urlparse(url).path
    return APIFY_REEL_ACTOR if "/reel" in path else APIFY_GENERAL_ACTOR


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
    response = requests.post(
        APIFY_RUN_SYNC_URL.format(actor=_instagram_actor_for(url)),
        params={"token": APIFY_TOKEN},
        json={"directUrls": [url]},
        timeout=120,
    )
    response.raise_for_status()
    items = response.json()
    if not items:
        raise RuntimeError("Apify n'a rien renvoyé pour ce lien")
    item = items[0]

    media_paths: list[str] = []
    video_url = item.get("videoUrl")
    child_posts = item.get("childPosts") or item.get("sidecarMedias") or []
    if video_url:
        media_paths.append(_download(video_url, workdir, "reel.mp4"))
    elif child_posts:
        for i, child in enumerate(child_posts):
            image_url = child.get("displayUrl") or child.get("imageUrl")
            if image_url:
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


def _fetch_tiktok(url: str, workdir: str) -> FetchedMedia:
    output_path = os.path.join(workdir, "reel.mp4")
    subprocess.run(["yt-dlp", "-o", output_path, url], check=True, capture_output=True)
    info = subprocess.run(["yt-dlp", "--dump-json", url], check=True, capture_output=True, text=True)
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
