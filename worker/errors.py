from typing import Optional


class QuotaExceededError(RuntimeError):
    """Quota gratuit journalier épuisé (Google Places ou Gemini) : le job
    doit attendre le renouvellement du quota, pas échouer.

    retry_after_s, quand l'API le précise (Gemini renvoie un vrai délai en
    secondes), évite d'attendre 24h à l'aveugle alors que le quota revient
    bien plus tôt."""

    def __init__(self, message: str, retry_after_s: Optional[float] = None):
        super().__init__(message)
        self.retry_after_s = retry_after_s
