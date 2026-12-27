import hashlib
import hmac

from django.conf import settings
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.shipments.services import upsert_ndr_event

from .client import TMSClient, TMSClientError
from .models import TMSCallLog
from .serializers import TMSCallLogSerializer


def _verify_webhook_signature(request) -> bool:
    """Verify the required HMAC-SHA256 signature on the raw request body."""
    secret = getattr(settings, "TMS_WEBHOOK_SECRET", "").strip()
    if not secret:
        return False
    sig = (request.headers.get("X-TMS-Signature") or "").strip()
    if not sig:
        return False
    if sig.startswith("sha256="):
        sig = sig.removeprefix("sha256=")
    if len(sig) != 64 or any(char not in "0123456789abcdefABCDEF" for char in sig):
        return False
    expected = hmac.new(secret.encode("utf-8"), request.body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(sig.lower(), expected)


class NDRWebhookView(APIView):
    """Receive ndr.created webhook events from the Dellivery TMS sandbox."""

    def post(self, request):
        if not _verify_webhook_signature(request):
            return Response(
                {"error": "Webhook authentication unavailable or signature invalid."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        payload = request.data
        event_data = payload.get("data") if isinstance(payload, dict) and "data" in payload else payload
        if not isinstance(event_data, dict):
            return Response({"error": "Invalid webhook payload."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            shipment, created = upsert_ndr_event(event_data, source="tms_webhook")
        except ValueError as exc:
            return Response({"error": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(
            {
                "accepted": True,
                "created": created,
                "ndr_id": shipment.ndr_id,
                "awb": shipment.awb,
            },
            status=status.HTTP_200_OK,
        )


class PollNDRView(APIView):
    """Poll paginated NDR events from the configured TMS sandbox."""

    def post(self, request):
        max_pages = int(request.data.get("max_pages", 1))
        status_filter = str(request.data.get("status", "open"))
        client = TMSClient()
        page = 1
        fetched = 0
        created = 0
        skipped = 0

        try:
            while page <= max_pages:
                data = client.fetch_ndr_page(status=status_filter, page=page, per_page=50)
                items = data.get("items") or data.get("data") or data.get("results") or []
                for item in items:
                    _, was_created = upsert_ndr_event(item, source="tms_poll")
                    fetched += 1
                    if was_created:
                        created += 1
                    else:
                        skipped += 1
                next_page = data.get("next_page")
                if not next_page:
                    break
                page = int(next_page)
        except TMSClientError as exc:
            return Response(
                {"error": str(exc), "fetched": fetched, "created": created},
                status=exc.status_code or status.HTTP_502_BAD_GATEWAY,
            )

        return Response(
            {"fetched": fetched, "created": created, "skipped_existing": skipped},
            status=status.HTTP_200_OK,
        )


class TMSCallLogListView(generics.ListAPIView):
    serializer_class = TMSCallLogSerializer
    queryset = TMSCallLog.objects.all()
