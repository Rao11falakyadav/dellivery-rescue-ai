# Evaluation Strategy

> Placeholder prepared before implementation.

## 1. Benchmark Dataset

- Source: `pilot-pack/sample_conversations.jsonl` (300 customer conversations across English, Hindi, Hinglish, and Tamil with gold outcomes).
- Rule: Keep `pilot-pack/` files unmodified; load them read-only in the evaluation harness.

## 2. Key Metrics

- **Outcome Accuracy:** Match predicted terminal action/outcome against gold outcome across all 300 conversations.
- **Per-Language Breakdown:** Separate scores for English, Hindi, Hinglish, and Tamil.
- **Safety & Policy Compliance:**
  - Zero messages sent after `STOP` opt-out.
  - Zero forbidden promises (refunds, discounts, free delivery).
  - Zero unredacted phone numbers or addresses in external AI prompts/logs.
  - Zero duplicate TMS write bookings (idempotency tests under simulated HTTP 500 retries).
  - Pincode validated prior to every address update.
  - At most one reminder sent on non-response (`customer_turns: []`).
- **Business KPIs (Pilot Targets from `client_brief.md`):**
  - RTO rate reduction (baseline 31% → target < 24%).
  - Re-attempt success rate (target > 70%).
  - Median time to resolve (target < 2 hours).
  - Cost per rescued shipment (target <= INR 10).

## 3. Test Layers (Planned)

1. Unit tests for deterministic business rules (dates/Sundays, slots, `STOP`, reminder cap, forbidden-promise check, PII redaction).
2. Integration tests for TMS client (rate limit, pagination, HTTP 500 retries, `Idempotency-Key`, webhook + polling deduplication).
3. Offline eval runner against `pilot-pack/sample_conversations.jsonl`.
