import os
import sys
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
os.environ.setdefault("GEMINI_API_KEY", "fake-for-this-test")

from google.genai.errors import ClientError, ServerError  # noqa: E402

import extract  # noqa: E402
from errors import QuotaExceededError, TemporaryUnavailableError  # noqa: E402

QUOTA_ERROR_JSON = {
    "error": {"code": 429, "message": "quota exceeded", "status": "RESOURCE_EXHAUSTED"},
    "details": [{"@type": "type.googleapis.com/google.rpc.RetryInfo", "retryDelay": "66473s"}],
}
OVERLOAD_ERROR_JSON = {"error": {"code": 503, "message": "high demand", "status": "UNAVAILABLE"}}


def test_quota_exceeded_reads_real_retry_delay():
    with patch.object(extract.genai, "Client") as MockClient:
        MockClient.return_value.models.generate_content.side_effect = ClientError(429, QUOTA_ERROR_JSON, None)
        try:
            extract.extract_places([], "légende", None)
            assert False, "aurait dû lever QuotaExceededError"
        except QuotaExceededError as exc:
            assert exc.retry_after_s == 66473.0


def test_repeated_server_overload_is_retried_soon_not_failed_forever():
    with patch.object(extract.genai, "Client") as MockClient, patch.object(extract.time, "sleep"):
        MockClient.return_value.models.generate_content.side_effect = ServerError(503, OVERLOAD_ERROR_JSON, None)
        try:
            extract.extract_places([], "légende", None)
            assert False, "aurait dû lever TemporaryUnavailableError"
        except TemporaryUnavailableError as exc:
            assert exc.retry_after_s > 0
