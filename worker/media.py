"""Extrait une image de la vidéo au bon moment, la compresse en WebP
(~100 Ko visé) et l'envoie dans Supabase Storage (bucket "media")."""

import os
import subprocess
import uuid

import requests

SUPABASE_URL = os.environ["SUPABASE_URL"]
SUPABASE_SERVICE_ROLE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
BUCKET = "media"
TARGET_BYTES = 150 * 1024


def extract_frame(video_path: str, timestamp_s: float, out_dir: str) -> str:
    out_path = os.path.join(out_dir, f"frame_{uuid.uuid4().hex}.webp")
    for quality in (70, 50, 35, 20):
        subprocess.run(
            [
                "ffmpeg", "-y", "-ss", str(timestamp_s), "-i", video_path,
                "-frames:v", "1", "-vf", "scale=1600:-2",
                "-quality", str(quality), out_path,
            ],
            check=True,
            capture_output=True,
        )
        if os.path.getsize(out_path) <= TARGET_BYTES:
            break
    return out_path


def upload_image(local_path: str, place_id: str) -> str:
    storage_path = f"{place_id}/{uuid.uuid4().hex}.webp"
    with open(local_path, "rb") as f:
        response = requests.post(
            f"{SUPABASE_URL}/storage/v1/object/{BUCKET}/{storage_path}",
            headers={
                "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
                "Content-Type": "image/webp",
            },
            data=f.read(),
            timeout=30,
        )
    response.raise_for_status()
    return storage_path
