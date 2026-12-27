"""Deterministic business-rule guardrails grounded in client_brief.md & kickoff_transcript.md."""
from __future__ import annotations

import re
from datetime import date, timedelta
from zoneinfo import ZoneInfo

IST = ZoneInfo("Asia/Kolkata")
ALLOWED_SLOTS = frozenset({"morning", "afternoon", "evening"})
MAX_REMINDERS = 1

_STOP_PATTERNS = (
    r"\bstop\b",
    r"\bunsubscribe\b",
    r"\bdo not message\b",
    r"\bdon'?t message\b",
    r"\bmat bhejo\b",
    r"\bband karo\b",
    r"\bmessage mat\b",
    r"मैसेज मत",
    r"बंद करो",
    r"நிறுத்து",
)
_STOP_RE = re.compile("|".join(_STOP_PATTERNS), re.IGNORECASE)

_ABUSE_PATTERNS = (
    r"\bidiot(?:s)?\b",
    r"\buseless\b",
    r"\bstupid\b",
    r"\bgo to hell\b",
    r"\bworst company\b",
    r"\bscam(?:mer)?s?\b",
    r"\bfraud\b",
    r"\bbakwas\b",
    r"\bbekaar\b",
    r"\bpagal\b",
    r"\bdimaag mat khao\b",
    r"\bchutiya\b",
    r"\bharami\b",
    r"बेकार",
    r"परेशान मत",
    r"पागल",
    r"பயனற்ற",
    r"தொல்லை",
)
_ABUSE_RE = re.compile("|".join(_ABUSE_PATTERNS), re.IGNORECASE)

_FORBIDDEN_PROMISE_RE = re.compile(
    r"(\brefund\b|\bdiscount\b|\bfree delivery\b|\b\d{1,2}\s*%\s*off\b|\bcashback\b|\bwaive(?:d)?\b|छूट|रिफंड|तள்ளுபடி|தள்ளுபடி)",
    re.IGNORECASE,
)

_PINCODE_RE = re.compile(r"^\d{6}$")


def can_send_outbound(conversation) -> bool:
    """Never message a customer who has opted out via STOP."""
    return not bool(conversation.opted_out or conversation.shipment.opted_out)


def is_stop_request(text: str) -> bool:
    return bool(_STOP_RE.search(text or ""))


def is_abusive_text(text: str) -> bool:
    return bool(_ABUSE_RE.search(text or ""))


def contains_forbidden_promise(text: str) -> bool:
    """Brands forbid promising refunds, discounts, cashback, or free delivery."""
    return bool(_FORBIDDEN_PROMISE_RE.search(text or ""))


def validate_slot(slot: str) -> tuple[bool, str]:
    normalized = (slot or "").strip().lower()
    if normalized in ALLOWED_SLOTS:
        return True, ""
    return False, f"Invalid slot '{slot}'. Allowed slots: morning, afternoon, evening."


def validate_reattempt_date(target: date, today_ist: date | None = None) -> tuple[bool, str]:
    """Re-attempts must be today to 3 days ahead (IST), and never on Sunday."""
    today = today_ist or date.today()
    max_date = today + timedelta(days=3)
    if target < today:
        return False, "Re-attempt date cannot be in the past."
    if target > max_date:
        return False, "Re-attempt date must be within 3 days from today (IST)."
    if target.weekday() == 6:  # Sunday
        return False, "Deliveries cannot be rescheduled on Sunday."
    return True, ""


def next_valid_reattempt_date(day_offset: int = 1, today_ist: date | None = None) -> date:
    """Return a valid non-Sunday date starting from today_ist + day_offset within +3 days."""
    today = today_ist or date.today()
    clamped = max(0, min(3, day_offset))
    candidate = today + timedelta(days=clamped)
    if candidate.weekday() == 6:
        if clamped < 3:
            candidate = candidate + timedelta(days=1)
        elif clamped > 0:
            candidate = candidate - timedelta(days=1)
    return candidate


def validate_address_fields(line1: str, landmark: str, pincode: str) -> tuple[bool, str]:
    """Desk requires house/line1, landmark, and a valid 6-digit pincode."""
    if not (line1 or "").strip():
        return False, "House number / street address (line1) is required."
    if not (landmark or "").strip():
        return False, "A landmark is required for address correction."
    if not _PINCODE_RE.match((pincode or "").strip()):
        return False, "A valid 6-digit pincode is required."
    return True, ""
