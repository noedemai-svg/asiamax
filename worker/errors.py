class QuotaExceededError(RuntimeError):
    """Quota gratuit journalier épuisé (Google Places ou Gemini) : le job
    doit attendre le renouvellement du quota, pas échouer."""
