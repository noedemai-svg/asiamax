"""Extraction des lieux depuis une vidéo / des images d'un réel.

SEUL module qui parle à l'IA (isolé ici pour pouvoir changer de modèle
sans toucher au reste du pipeline). Un seul appel, avec la vidéo ou les
images, la légende et le tag de lieu ; renvoie une liste de lieux au
format JSON validé par schéma.

Vérifié le 30/11/2026 contre le SDK google-genai réellement installé
(`client.models.generate_content`, `types.Part.from_bytes`,
`types.GenerateContentConfig`) : `response_json_schema` est le bon champ
pour un schéma JSON standard comme RESPONSE_SCHEMA ci-dessous (`response_schema`
existe aussi mais attend plutôt un `types.Schema`/schéma OpenAPI).

Important (trouvé en testant en vrai, pas dans la doc) : le niveau gratuit
limite gemini-3.8-flash à 20 appels par JOUR (429 RESOURCE_EXHAUSTED, traité
comme le quota Google Places : le job attend, il n'échoue pas). Mais même
quota libre, gemini-3.8-flash (et 3.6-flash) renvoient du 503 "high demand"
en continu sur le niveau gratuit (problème connu, signalé sur le forum
officiel Google, pas spécifique à ce projet). Testé en vrai le 02/12/2026 :
gemini-3.5-flash-lite répond quand les deux autres sont saturés, et extrait
correctement un lieu réel (pipeline complet jusqu'en base). Devenu le modèle
par défaut ; GEMINI_MODEL permet de forcer un autre modèle sans toucher au code.
"""

import json
import os
import time
from typing import Optional, TypedDict

from google import genai
from google.genai import types
from google.genai.errors import ClientError, ServerError

from errors import QuotaExceededError, TemporaryUnavailableError

# Le nom exact du modèle Flash change souvent : vérifie-le dans la doc Google
# (ai.google.dev/gemini-api/docs/models) avant de changer la valeur par défaut.
MODEL_NAME = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")

CATEGORIES = ["manger", "boire", "culture", "nature", "loisirs", "shopping", "sortir", "pratique"]
KINDS = ["point", "area", "route", "chain", "taste", "tip"]

RESPONSE_SCHEMA = {
    "type": "object",
    "properties": {
        "places": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "name_en": {"type": "string"},
                    "name_local": {"type": "string"},
                    "name_transcription": {"type": "string"},
                    "city": {"type": "string"},
                    "country": {"type": "string"},
                    "category": {"type": "string", "enum": CATEGORIES},
                    "kind": {"type": "string", "enum": KINDS},
                    "rank": {"type": "integer"},
                    "timestamp_s": {"type": "number"},
                    "slide_index": {"type": "integer"},
                    "extra_timestamps_s": {"type": "array", "items": {"type": "number"}, "maxItems": 2},
                    "extra_slide_indices": {"type": "array", "items": {"type": "integer"}, "maxItems": 2},
                    "price_min": {"type": "number"},
                    "price_max": {"type": "number"},
                    "currency": {"type": "string"},
                    "extra_transport": {"type": "string"},
                    "tips": {"type": "string"},
                    "dishes_to_order": {"type": "string"},
                    "creator_opinion": {"type": "string"},
                    "summary": {"type": "string"},
                    "confidence": {"type": "string", "enum": ["high", "medium", "low"]},
                },
                "required": ["name_en", "city", "country", "category", "kind", "summary", "confidence"],
            },
        },
    },
    "required": ["places"],
}


class ExtractedPlace(TypedDict, total=False):
    name_en: str
    name_local: Optional[str]
    name_transcription: Optional[str]
    city: str
    country: str
    category: str
    kind: str
    rank: Optional[int]
    timestamp_s: Optional[float]
    slide_index: Optional[int]
    extra_timestamps_s: Optional[list[float]]
    extra_slide_indices: Optional[list[int]]
    price_min: Optional[float]
    price_max: Optional[float]
    currency: Optional[str]
    extra_transport: Optional[str]
    tips: Optional[str]
    dishes_to_order: Optional[str]
    creator_opinion: Optional[str]
    summary: str
    confidence: str


PROMPT_TEMPLATE = (
    "Tu regardes un réel de voyage en Asie. Légende : {caption!r}. "
    "Tag de lieu : {location_tag}.\n"
    "Liste chaque lieu réellement montré ou cité (un \"top 10\" donne 10 entrées, "
    "chacune avec son rang). {timestamp_instruction} Si ce même lieu réapparaît "
    "ailleurs (plan large, autre angle...), donne aussi jusqu'à 2 moments "
    "supplémentaires dans {extra_field} (vide sinon, jamais de doublon du moment "
    "déjà donné), en choisissant chaque fois un instant où le lieu est net et "
    "bien visible à l'écran, jamais un écran de transition, de titre ou de texte "
    "incrusté par-dessus.\n"
    "N'invente jamais un lieu absent de la vidéo. Ne remplis price_min/price_max/"
    "currency QUE si un prix est vraiment dit à voix haute, écrit à l'écran ou "
    "dans la légende — laisse ces trois champs vides si aucun prix n'apparaît "
    "nulle part ; n'invente jamais de montant ni de devise. Quand la légende "
    "donne une petite phrase propre à un lieu (ex. liste numérotée), reprends-la "
    "dans tips ou creator_opinion plutôt que de laisser ces champs vides. "
    "Résumé réécrit (summary), sans codes promo, hashtags ni bavardage. Donne "
    "ton degré de certitude (confidence)."
)


def _retry_delay_s(exc: ClientError) -> Optional[float]:
    """Lit le délai réel renvoyé par Gemini (google.rpc.RetryInfo), par ex.
    'retryDelay': '66473s', plutôt que de deviner un report à 24h."""
    for detail in (getattr(exc, "details", None) or {}).get("details", []):
        if str(detail.get("@type", "")).endswith("RetryInfo"):
            delay = detail.get("retryDelay", "")
            if isinstance(delay, str) and delay.endswith("s"):
                try:
                    return float(delay[:-1])
                except ValueError:
                    return None
    return None


def extract_places(media_paths: list[str], caption: str, location_tag: Optional[str]) -> list[ExtractedPlace]:
    client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
    is_video = len(media_paths) == 1 and media_paths[0].endswith(".mp4")

    parts = []
    for path in media_paths:
        with open(path, "rb") as f:
            data = f.read()
        mime_type = "video/mp4" if path.endswith(".mp4") else "image/jpeg"
        parts.append(types.Part.from_bytes(data=data, mime_type=mime_type))

    if is_video:
        timestamp_instruction = (
            "C'est une vidéo : donne pour CHAQUE lieu un timestamp_s obligatoire "
            "(jamais de slide_index, ça n'a pas de sens pour une vidéo)."
        )
        extra_field = "extra_timestamps_s"
    else:
        timestamp_instruction = (
            "C'est un carrousel de diapos : donne pour CHAQUE lieu un slide_index "
            "obligatoire (jamais de timestamp_s, ça n'a pas de sens pour des diapos)."
        )
        extra_field = "extra_slide_indices"

    parts.append(
        PROMPT_TEMPLATE.format(
            caption=caption,
            location_tag=location_tag or "aucun",
            timestamp_instruction=timestamp_instruction,
            extra_field=extra_field,
        )
    )

    config = types.GenerateContentConfig(
        response_mime_type="application/json",
        response_json_schema=RESPONSE_SCHEMA,
    )

    # Le modèle Flash est parfois en "high demand" (503) : quelques essais
    # espacés suffisent généralement. Un vrai 429 (quota épuisé) ne se résout
    # pas en réessayant tout de suite : on le laisse remonter immédiatement.
    last_error: Exception | None = None
    waits = (0, 15, 30, 60)
    for attempt, wait_s in enumerate(waits):
        if wait_s:
            time.sleep(wait_s)
        try:
            response = client.models.generate_content(model=MODEL_NAME, contents=parts, config=config)
            data = json.loads(response.text)
            return data["places"]
        except ClientError as exc:
            if "RESOURCE_EXHAUSTED" in str(exc):
                raise QuotaExceededError(str(exc), retry_after_s=_retry_delay_s(exc)) from exc
            raise
        except ServerError as exc:
            last_error = exc
            print(f"Gemini indisponible (essai {attempt + 1}/{len(waits)}) : {exc}")
    # "High demand" après plusieurs essais : une panne passagère, pas un
    # échec définitif. Le job repart tout seul bientôt plutôt que de dormir
    # en "to_check" en attendant que quelqu'un le relance à la main.
    raise TemporaryUnavailableError(str(last_error)) from last_error
