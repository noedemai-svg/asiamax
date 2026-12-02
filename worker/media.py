"""Extrait une image de la vidéo au bon moment, la compresse en WebP
(~100 Ko visé) et l'envoie dans Supabase Storage (bucket "media").

Utilise PyAV (ffmpeg embarqué via pip) plutôt que la commande ffmpeg en
ligne de commande : rien à installer sur la machine (locale ou CI).
"""

import os
import uuid

import av
import requests
from PIL import Image

SUPABASE_URL = os.environ["SUPABASE_URL"]
SUPABASE_SERVICE_ROLE_KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
BUCKET = "media"
TARGET_BYTES = 150 * 1024
MAX_DIMENSION = 1600


def video_duration_s(video_path: str) -> float:
    """Pour le repli quand Gemini ne donne aucun timestamp_s sur une vidéo :
    mieux vaut une image prise au milieu (probablement du vrai contenu)
    qu'une image à 0s (souvent un écran de titre/transition)."""
    container = av.open(video_path)
    duration = container.duration / av.time_base if container.duration else 0.0
    container.close()
    return duration


def extract_frame(video_path: str, timestamp_s: float, out_dir: str) -> str:
    container = av.open(video_path)
    stream = container.streams.video[0]
    try:
        container.seek(int(max(timestamp_s, 0) * 1_000_000))
    except Exception:
        pass  # certaines vidéos refusent le seek direct ; on décode depuis le début

    frame = None
    for f in container.decode(stream):
        frame = f
        if f.time is not None and f.time >= timestamp_s:
            break
    container.close()
    if frame is None:
        raise RuntimeError(f"Aucune image trouvée à {timestamp_s}s dans la vidéo")

    image: Image.Image = frame.to_image()
    scale = min(1, MAX_DIMENSION / max(image.width, image.height))
    if scale < 1:
        image = image.resize((round(image.width * scale), round(image.height * scale)))

    out_path = os.path.join(out_dir, f"frame_{uuid.uuid4().hex}.webp")
    for quality in (70, 50, 35, 20):
        image.save(out_path, "WEBP", quality=quality)
        if os.path.getsize(out_path) <= TARGET_BYTES:
            break
    return out_path


def compress_image(image_path: str, out_dir: str) -> str:
    """Pour un carrousel : la diapo est déjà une image, pas une vidéo à décoder."""
    image = Image.open(image_path).convert("RGB")
    scale = min(1, MAX_DIMENSION / max(image.width, image.height))
    if scale < 1:
        image = image.resize((round(image.width * scale), round(image.height * scale)))

    out_path = os.path.join(out_dir, f"frame_{uuid.uuid4().hex}.webp")
    for quality in (70, 50, 35, 20):
        image.save(out_path, "WEBP", quality=quality)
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
    if not response.ok:
        raise RuntimeError(f"Upload Storage : HTTP {response.status_code} — {response.text}")
    return storage_path
