from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

AllowedAction = Literal[
    "reattempt",
    "address_update",
    "prepaid",
    "rto",
    "opt_out",
    "close_politely",
    "no_reply",
    "no_promise",
    "redirect",
    "escalate",
    "clarify",
]


class AgentDecision(BaseModel):
    action: AllowedAction
    language: Literal["en", "hi", "hinglish", "ta"] = "en"
    confidence: float = Field(default=0.9, ge=0.0, le=1.0)
    reply_text: str
    slot: Literal["morning", "afternoon", "evening"] | None = None
    day_offset: int | None = Field(default=None, ge=0, le=3)
    pincode: str | None = None
    reason: str = ""
