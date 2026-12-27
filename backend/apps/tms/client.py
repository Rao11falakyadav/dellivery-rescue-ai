from __future__ import annotations

import hashlib
import time
from typing import Any

import httpx
from django.conf import settings

from .models import TMSCallLog


class TMSClientError(Exception):
    """Raised when the TMS sandbox returns an error or is not configured."""

    def __init__(self, message: str, status_code: int | None = None):
        super().__init__(message)
        self.status_code = status_code


def make_idempotency_key(action: str, awb: str, payload_signature: str) -> str:
    """Create a deterministic Idempotency-Key for a logical TMS write action."""
    digest = hashlib.sha256(f"{action}:{awb}:{payload_signature}".encode("utf-8")).hexdigest()[:24]
    return f"dlv-{action}-{awb}-{digest}"


class TMSClient:
    """HTTP adapter for the Dellivery TMS sandbox API.

    Honors:
    - Bearer authentication via TMS_API_KEY
    - 30 requests/min rate limit spacing & 429 Retry-After
    - Retry with exponential backoff on 5xx responses
    - Idempotency-Key header on all state-changing POST writes
    - Honest failure propagation (never fabricates successful responses)
    """

    def __init__(
        self,
        base_url: str | None = None,
        api_key: str | None = None,
        rate_limit_per_min: int | None = None,
        max_retries: int | None = None,
        http_client: httpx.Client | None = None,
        sleep_fn=time.sleep,
    ):
        self.base_url = (base_url or settings.TMS_BASE_URL).rstrip("/")
        self.api_key = (api_key if api_key is not None else settings.TMS_API_KEY).strip()
        self.rate_limit_per_min = rate_limit_per_min or settings.TMS_RATE_LIMIT_PER_MIN
        self.max_retries = max_retries if max_retries is not None else settings.TMS_MAX_RETRIES
        self._min_interval = 60.0 / max(1, self.rate_limit_per_min)
        self._last_request_at = 0.0
        self._http_client = http_client
        self._sleep = sleep_fn

    def _ensure_api_key(self) -> None:
        if not self.api_key:
            raise TMSClientError(
                "TMS_API_KEY is not configured. Create a tenant key via POST /v1/sandbox/tenants "
                "and set TMS_API_KEY in backend/.env."
            )

    def _throttle(self) -> None:
        now = time.monotonic()
        elapsed = now - self._last_request_at
        if self._last_request_at > 0 and elapsed < self._min_interval:
            self._sleep(self._min_interval - elapsed)
        self._last_request_at = time.monotonic()

    def _request(
        self,
        method: str,
        path: str,
        *,
        params: dict[str, Any] | None = None,
        json_body: dict[str, Any] | None = None,
        idempotency_key: str = "",
        require_auth: bool = True,
    ) -> dict[str, Any]:
        if require_auth:
            self._ensure_api_key()

        if method.upper() == "POST" and require_auth and not idempotency_key and path.startswith("/v1/shipments/"):
            raise ValueError("All shipment write requests must provide an Idempotency-Key.")

        headers: dict[str, str] = {"Accept": "application/json"}
        if require_auth and self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        if idempotency_key:
            headers["Idempotency-Key"] = idempotency_key

        url = f"{self.base_url}{path}"
        start = time.monotonic()
        attempts = 0
        last_status: int | None = None
        last_error = ""

        client = self._http_client or httpx.Client(timeout=20.0)
        close_client = self._http_client is None
        try:
            for attempt in range(1, self.max_retries + 2):
                attempts = attempt
                self._throttle()
                try:
                    response = client.request(
                        method=method.upper(),
                        url=url,
                        params=params,
                        json=json_body,
                        headers=headers,
                    )
                    last_status = response.status_code

                    if response.status_code == 429 and attempt <= self.max_retries:
                        retry_after = float(response.headers.get("Retry-After", "2"))
                        self._sleep(max(retry_after, 0.1))
                        continue

                    if 500 <= response.status_code < 600 and attempt <= self.max_retries:
                        self._sleep(min(2 ** (attempt - 1), 8))
                        continue

                    latency_ms = int((time.monotonic() - start) * 1000)
                    if 200 <= response.status_code < 300:
                        self._log_call(method, path, last_status, idempotency_key, attempts, latency_ms, True, "")
                        return response.json() if response.content else {}

                    last_error = f"TMS returned HTTP {response.status_code}: {response.text[:300]}"
                    self._log_call(method, path, last_status, idempotency_key, attempts, latency_ms, False, last_error)
                    raise TMSClientError(last_error, status_code=last_status)
                except httpx.RequestError as exc:
                    last_error = f"TMS network error: {exc}"
                    if attempt <= self.max_retries:
                        self._sleep(min(2 ** (attempt - 1), 8))
                        continue
                    latency_ms = int((time.monotonic() - start) * 1000)
                    self._log_call(method, path, last_status, idempotency_key, attempts, latency_ms, False, last_error)
                    raise TMSClientError(last_error) from exc

            latency_ms = int((time.monotonic() - start) * 1000)
            self._log_call(method, path, last_status, idempotency_key, attempts, latency_ms, False, last_error)
            raise TMSClientError(last_error or "TMS request failed after retries.", status_code=last_status)
        finally:
            if close_client:
                client.close()

    def _log_call(
        self,
        method: str,
        path: str,
        status_code: int | None,
        idempotency_key: str,
        attempt_count: int,
        latency_ms: int,
        succeeded: bool,
        error_message: str,
    ) -> None:
        TMSCallLog.objects.create(
            method=method.upper(),
            path=path,
            status_code=status_code,
            idempotency_key=idempotency_key,
            attempt_count=attempt_count,
            latency_ms=latency_ms,
            succeeded=succeeded,
            error_message=error_message[:1000],
        )

    def fetch_ndr_page(
        self,
        status: str = "open",
        page: int = 1,
        per_page: int = 50,
        awb: str | None = None,
    ) -> dict[str, Any]:
        params: dict[str, Any] = {"status": status, "page": page, "per_page": per_page}
        if awb:
            params["awb"] = awb
        return self._request("GET", "/v1/ndr", params=params)

    def get_shipment(self, awb: str) -> dict[str, Any]:
        return self._request("GET", f"/v1/shipments/{awb}")

    def check_pincode(self, pincode: str) -> dict[str, Any]:
        return self._request("GET", f"/v1/pincodes/{pincode}")

    def schedule_reattempt(
        self,
        awb: str,
        date_str: str,
        slot: str,
        note: str = "",
        idempotency_key: str | None = None,
    ) -> dict[str, Any]:
        key = idempotency_key or make_idempotency_key("reattempt", awb, f"{date_str}:{slot}")
        return self._request(
            "POST",
            f"/v1/shipments/{awb}/reattempt",
            json_body={"date": date_str, "slot": slot, "note": note},
            idempotency_key=key,
        )

    def update_address(
        self,
        awb: str,
        line1: str,
        landmark: str,
        city: str,
        pincode: str,
        idempotency_key: str | None = None,
    ) -> dict[str, Any]:
        key = idempotency_key or make_idempotency_key("address", awb, f"{pincode}:{line1}")
        return self._request(
            "POST",
            f"/v1/shipments/{awb}/address",
            json_body={
                "line1": line1,
                "landmark": landmark,
                "city": city,
                "pincode": pincode,
            },
            idempotency_key=key,
        )

    def switch_to_prepaid(self, awb: str, idempotency_key: str | None = None) -> dict[str, Any]:
        key = idempotency_key or make_idempotency_key("prepaid", awb, "prepaid")
        return self._request(
            "POST",
            f"/v1/shipments/{awb}/payment-mode",
            json_body={"mode": "prepaid"},
            idempotency_key=key,
        )

    def mark_rto(self, awb: str, reason: str, idempotency_key: str | None = None) -> dict[str, Any]:
        key = idempotency_key or make_idempotency_key("rto", awb, reason)
        return self._request(
            "POST",
            f"/v1/shipments/{awb}/rto",
            json_body={"reason": reason},
            idempotency_key=key,
        )

    def opt_out(self, awb: str, idempotency_key: str | None = None) -> dict[str, Any]:
        key = idempotency_key or make_idempotency_key("optout", awb, "stop")
        return self._request(
            "POST",
            f"/v1/shipments/{awb}/opt-out",
            json_body={},
            idempotency_key=key,
        )

    def register_webhook(self, url: str) -> dict[str, Any]:
        return self._request("POST", "/v1/webhooks", json_body={"url": url})
