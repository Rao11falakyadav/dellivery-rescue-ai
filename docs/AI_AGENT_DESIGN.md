# AI Agent Design

> Placeholder prepared before implementation. Grounded in `pilot-pack/client_brief.md` and `pilot-pack/kickoff_transcript.md`.

## 1. Objectives

- Respond to NDR customers in **English, Hindi (Devanagari), Hinglish (Roman script), or Tamil** matching the customer's language.
- Classify the failure reason and customer intent using structured outputs.
- Resolve eligible cases via tool calls:
  - Reschedule delivery (today to +3 days, no Sundays; `morning`, `afternoon`, `evening`).
  - Correct address (require house number, landmark, and pincode; validate pincode via TMS before write).
  - Switch COD to prepaid (trigger TMS payment link; never offer discounts).
  - Mark RTO when a customer insists they never ordered the shipment (after polite confirmation).
  - Process `STOP` opt-out immediately and halt all future outreach.
  - End politely and escalate if customer is abusive.
  - Send at most **one** reminder on non-response, then escalate to the human desk.

## 2. Guardrails & Policy Constraints

- **No forbidden promises:** Never promise refunds, discounts, or free delivery.
- **No double-booking:** Every state-changing TMS tool call must use a deterministic `Idempotency-Key`.
- **PII protection:** Redact or tokenize customer phone numbers and raw addresses before sending prompts to external LLM APIs or writing external AI logs.
- **Honest outcomes:** Never report a reschedule, address fix, payment link, or opt-out as succeeded unless the TMS confirmed it.
- **Cost awareness:** Track token/API cost per conversation against the INR 10 per rescued shipment target.

## 3. Planned Modular Components

- `pii.py` — Redaction/tokenization and safe logging helpers.
- `schemas.py` — Structured input/output contracts (intent, language, slots, escalation reason).
- `policies.py` — Deterministic business-rule checks (date window, Sundays, slots, reminder limit, STOP keywords, forbidden-promise filter).
- `tools.py` — Controlled tool wrappers around `apps/tms` and `apps/operations`.
- `orchestrator.py` — Turn execution loop, model adapter interface, and trace recording.
