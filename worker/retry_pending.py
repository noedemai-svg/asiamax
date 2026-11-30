"""Relance les import_job 'pending' dont next_attempt_at est passé (reportés
la veille pour quota Gemini ou Google Places épuisé). Sans ce script, un job
reporté par `_postpone_job` ne repart jamais tout seul : rien d'autre ne
relit `next_attempt_at`. Appelé par .github/workflows/retry.yml, en plus du
déclenchement immédiat normal (`share` -> repository_dispatch -> import.yml).
"""

import sys
from datetime import datetime, timezone

import requests
from dotenv import load_dotenv

load_dotenv()

from main import HEADERS, SUPABASE_URL, process_job  # noqa: E402

if __name__ == "__main__":
    now = datetime.now(timezone.utc).isoformat()
    response = requests.get(
        f"{SUPABASE_URL}/rest/v1/import_job",
        headers=HEADERS,
        params={"select": "id,url", "status": "eq.pending", "next_attempt_at": f"lte.{now}"},
        timeout=30,
    )
    response.raise_for_status()
    due_jobs = response.json()
    print(f"{len(due_jobs)} job(s) à relancer")

    had_failure = False
    for job in due_jobs:
        print(f"Relance de {job['id']} ({job['url']})")
        try:
            process_job(job["id"], job["url"])
        except Exception:
            had_failure = True  # déjà enregistré en base par process_job ; on continue les autres

    if had_failure:
        sys.exit(1)
