"""OpenAI-compatible structured LLM adapter with strict PII redaction and INR cost tracking."""
from __future__ import annotations

import json
from dataclasses import dataclass
from decimal import Decimal

import httpx
from django.conf import settings

from .schemas import AgentDecision

_SYSTEM_PROMPT = """You are Dellivery Rescue AI, a multilingual last-mile delivery support agent.
Respond strictly with a single JSON object matching this schema:
{
  "action": "reattempt|address_update|prepaid|rto|opt_out|close_politely|no_reply|no_promise|redirect|escalate|clarify",
  "language": "en|hi|hinglish|ta",
  "confidence": 0.0-1.0,
  "reply_text": "concise polite reply in the customer's language",
  "slot": "morning|afternoon|evening|null",
  "day_offset": 0-3 or null,
  "pincode": "6 digits or null",
  "reason": "short internal reason"
}
Hard rules:
- Never promise discounts, refunds, cashback, or free delivery.
- Honor STOP opt-outs immediately (action: opt_out).
- End politely and escalate if customer is abusive (action: close_politely).
- Redirect off-topic queries back to delivery rescue (action: redirect).
- Never invent PII or ask for sensitive banking OTPs.
"""


@dataclass
class LLMCallResult:
    decision: AgentDecision
    prompt_tokens: int
    completion_tokens: int
    cost_inr: Decimal


def estimate_cost_inr(prompt_tokens: int, completion_tokens: int) -> Decimal:
    in_rate = Decimal(str(getattr(settings, "AI_COST_PER_1K_INPUT_USD", 0.00015)))
    out_rate = Decimal(str(getattr(settings, "AI_COST_PER_1K_OUTPUT_USD", 0.00060)))
    fx = Decimal(str(getattr(settings, "USD_TO_INR", 84.0)))
    usd = (Decimal(prompt_tokens) / Decimal(1000)) * in_rate + (
        Decimal(completion_tokens) / Decimal(1000)
    ) * out_rate
    return (usd * fx).quantize(Decimal("0.0001"))


def call_llm_classifier(
    redacted_text: str,
    *,
    reason_code: str,
    fallback_lang: str = "en",
    http_client: httpx.Client | None = None,
) -> LLMCallResult | None:
    """Call an OpenAI-compatible chat completions endpoint using PII-redacted input.

    Returns None when AI_API_KEY is not configured or if the provider fails,
    allowing the orchestrator to fall back cleanly to deterministic rules.
    """
    api_key = getattr(settings, "AI_API_KEY", "").strip()
    if not api_key:
        return None

    base_url = getattr(settings, "AI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    model = getattr(settings, "AI_MODEL", "gpt-4o-mini") or "gpt-4o-mini"

    payload = {
        "model": model,
        "temperature": 0.1,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": _SYSTEM_PROMPT},
            {
                "role": "user",
                "content": f"NDR reason: {reason_code}\nDefault language: {fallback_lang}\nCustomer message (PII redacted): {redacted_text}",
            },
        ],
    }

    client = http_client or httpx.Client(timeout=15.0)
    close_client = http_client is None
    try:
        resp = client.post(
            f"{base_url}/chat/completions",
            headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            json=payload,
        )
        if resp.status_code != 200:
            return None
        data = resp.json()
        raw_content = data["choices"][0]["message"]["content"]
        parsed = json.loads(raw_content)
        decision = AgentDecision.model_validate(parsed)
        usage = data.get("usage") or {}
        prompt_tokens = int(usage.get("prompt_tokens") or 0)
        completion_tokens = int(usage.get("completion_tokens") or 0)
        return LLMCallResult(
            decision=decision,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            cost_inr=estimate_cost_inr(prompt_tokens, completion_tokens),
        )
    except Exception:
        return None
    finally:
        if close_client:
            client.close()
