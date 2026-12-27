from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from django.conf import settings
from django.utils.dateparse import parse_datetime

from .models import Shipment


def upsert_ndr_event(payload: dict[str, Any], source: str = "tms_poll") -> tuple[Shipment, bool]:
    """Idempotently create or update a Shipment from a TMS NDR event payload."""
    ndr_id = str(payload.get("ndr_id") or "").strip()
    awb = str(payload.get("awb") or "").strip()
    if not ndr_id or not awb:
        raise ValueError("NDR event payload must include 'ndr_id' and 'awb'.")

    customer = payload.get("customer") or {}
    address = payload.get("address") or {}
    attempted_at_raw = payload.get("attempted_at")
    attempted_at = parse_datetime(attempted_at_raw) if isinstance(attempted_at_raw, str) else None

    defaults = {
        "awb": awb,
        "brand": str(payload.get("brand") or ""),
        "reason_code": str(payload.get("reason_code") or Shipment.ReasonCode.CUSTOMER_NOT_REACHABLE),
        "courier_remark": str(payload.get("courier_remark") or ""),
        "attempt_no": int(payload.get("attempt_no") or 1),
        "attempted_at": attempted_at,
        "payment_mode": str(payload.get("payment_mode") or "COD"),
        "cod_amount": payload.get("cod_amount") or 0,
        "customer_name": str(customer.get("name") or ""),
        "customer_phone": str(customer.get("phone") or ""),
        "preferred_language": customer.get("preferred_language") or None,
        "address_line1": str(address.get("line1") or ""),
        "address_landmark": str(address.get("landmark") or ""),
        "address_city": str(address.get("city") or ""),
        "address_pincode": str(address.get("pincode") or ""),
        "items": payload.get("items") or [],
        "raw_payload": payload,
        "source": source,
    }

    shipment, created = Shipment.objects.get_or_create(ndr_id=ndr_id, defaults=defaults)
    return shipment, created


def import_pilot_pack_events(limit: int | None = None) -> dict[str, int]:
    """Read-only import of pilot-pack/ndr_events.jsonl into the local database."""
    path: Path = Path(settings.PILOT_PACK_DIR) / "ndr_events.jsonl"
    if not path.exists():
        raise FileNotFoundError(f"Pilot pack file not found: {path}")

    created_count = 0
    skipped_count = 0
    processed = 0

    with path.open("r", encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if not line:
                continue
            payload = json.loads(line)
            _, created = upsert_ndr_event(payload, source="pilot_pack")
            if created:
                created_count += 1
            else:
                skipped_count += 1
            processed += 1
            if limit is not None and processed >= limit:
                break

    return {
        "processed": processed,
        "created": created_count,
        "skipped_existing": skipped_count,
    }
