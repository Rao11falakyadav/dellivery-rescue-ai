"""PII redaction utilities to prevent phone numbers and addresses from leaking to external AI logs."""
from __future__ import annotations

import re

# Matches Indian phone numbers with optional +91 / 0 prefix and separators
_PHONE_RE = re.compile(r"(?<!\d)(?:\+?91[\s\-]?)?[6-9]\d{4}[\s\-]?\d{5}(?!\d)")
_GENERIC_LONG_DIGITS_RE = re.compile(r"(?<!\d)\d{10,12}(?!\d)")
_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}")


def redact_pii(text: str, *, known_phone: str = "", known_address: str = "") -> str:
    """Replace phone numbers, emails, and known customer addresses with safe tokens."""
    if not text:
        return ""
    out = text
    if known_phone:
        cleaned = re.sub(r"\D", "", known_phone)
        out = out.replace(known_phone, "[PHONE_REDACTED]")
        if len(cleaned) >= 10:
            out = out.replace(cleaned[-10:], "[PHONE_REDACTED]")
    if known_address and len(known_address.strip()) >= 6:
        out = re.sub(re.escape(known_address.strip()), "[ADDRESS_REDACTED]", out, flags=re.IGNORECASE)

    out = _PHONE_RE.sub("[PHONE_REDACTED]", out)
    out = _GENERIC_LONG_DIGITS_RE.sub("[PHONE_REDACTED]", out)
    out = _EMAIL_RE.sub("[EMAIL_REDACTED]", out)
    return out
