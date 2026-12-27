# API Documentation

Verified against the live Dellivery TMS sandbox docs at `https://d2fx6o52qv8n2b.cloudfront.net/`.

## 1. External TMS Sandbox API

- **Base URL:** `https://d2fx6o52qv8n2b.cloudfront.net`
- **Auth:** `Authorization: Bearer <key>`
- **Tenant provisioning:** `POST /v1/sandbox/tenants` with body `{"name": "..."}`
- **Rate Limit:** 30 requests/minute per key (`429` + `Retry-After`)
- **Reliability:** Flaky sandbox; retry `5xx` responses with backoff.
- **Idempotency:** Write endpoints accept an `Idempotency-Key` header. Always pass a deterministic key per logical action to prevent duplicate re-attempts.
- **Date Rule:** Re-attempt dates must be today to 3 days ahead (IST), not Sunday.

| Method | Path | Body / Params | Notes |
| --- | --- | --- | --- |
| `GET` | `/v1/ndr` | `?status=open\|closed&page=1&per_page=50`, or `?awb=<awb>` | Paginated; `next_page` is `null` at the end. |
| `GET` | `/v1/shipments/{awb}` | — | Shipment, status, and timeline. |
| `POST` | `/v1/shipments/{awb}/reattempt` | `{"date":"YYYY-MM-DD","slot":"morning\|afternoon\|evening","note":"..."}` | Requires `Idempotency-Key`. |
| `POST` | `/v1/shipments/{awb}/address` | `{"line1":"...","landmark":"...","city":"...","pincode":"..."}` | Validate pincode first; requires `Idempotency-Key`. |
| `POST` | `/v1/shipments/{awb}/payment-mode` | `{"mode":"prepaid"}` | Triggers payment link; requires `Idempotency-Key`. |
| `POST` | `/v1/shipments/{awb}/rto` | `{"reason":"..."}` | Mark shipment for RTO; requires `Idempotency-Key`. |
| `POST` | `/v1/shipments/{awb}/opt-out` | `{}` | Permanent customer opt-out; requires `Idempotency-Key`. |
| `GET` | `/v1/pincodes/{pincode}` | — | Check pincode serviceability before address updates. |
| `POST` | `/v1/webhooks` | `{"url":"..."}` | Register webhook for `ndr.created` events. |
| `POST` | `/v1/sandbox/ndr` | `{"reason_code","language","customer_name"}` | Create a fresh sandbox NDR for testing. |

## 2. Internal Backend API

### Agent and TMS execution reporting

`POST /api/v1/agent/process/{conversation_id}/` defaults to `execute_tms=false`. In that mode, the agent processes the conversation and returns the proposed action with `execution_state: "simulated"`; the reply is explicitly prefixed as demo-only, and shipment resolution/payment/address status is not advanced. The operations activity log and shipment record expose `execution_state` and the proposed action. States are `pending`, `simulated`, `submitted`, `confirmed`, and `failed`. A shipment's operational resolution status changes only after an actual successful TMS client response. A failed write remains failed and does not count as a rescue. `execute_tms=true` may issue real sandbox TMS writes and must only be used with approved sandbox records.

Customer STOP is stored locally immediately to block further outbound messages. If remote TMS opt-out synchronization is enabled, its confirmed/failed state is tracked separately; local suppression remains effective on failure.

TMS webhooks require a configured `TMS_WEBHOOK_SECRET`. Requests without the secret configured, without `X-TMS-Signature`, or with malformed/incorrect HMAC-SHA256 signatures receive HTTP 401. The signature is checked against the raw request body with constant-time comparison.

Base prefix: `/api/v1/`

### Health
- `GET /api/v1/health/` — Service health check.

### Shipments & NDR Events (`apps/shipments`)
- `GET /api/v1/shipments/` — List shipments/NDR events (filters: `status`, `reason_code`, `language`, `awb`, `search`).
- `GET /api/v1/shipments/{awb}/` — Retrieve shipment details, NDR event, and latest conversation summary.
- `POST /api/v1/shipments/import-local/` — Read-only import from `pilot-pack/ndr_events.jsonl` (optional `?limit=`).

### TMS Sync & Webhooks (`apps/tms`)
- `POST /api/v1/tms/webhooks/ndr/` — Receive `ndr.created` webhook (idempotent deduplication by `ndr_id`).
- `POST /api/v1/tms/poll/` — Trigger paginated NDR poll from configured TMS sandbox (requires `TMS_API_KEY`).
- `GET /api/v1/tms/logs/` — Inspect recent TMS API call logs (auth tokens and customer PII redacted).

### Conversations (`apps/conversations`)
- `GET /api/v1/conversations/` — List conversation threads (filters: `status`, `language`, `opted_out`, `escalated`).
- `GET /api/v1/conversations/{id}/` — Get conversation thread with ordered messages and latest agent decision.
- `POST /api/v1/conversations/{id}/messages/` — Append a customer or desk message (enforces `STOP` opt-out rules and single-reminder cap).
- `POST /api/v1/conversations/{id}/reminder/` — Trigger the single allowed follow-up reminder.

### Agent (`apps/agent`)
- `POST /api/v1/agent/process/{conversation_id}/` — Run one structured agent turn with PII redaction, policy guardrails, and optional TMS write-back.
- `GET /api/v1/agent/activity/` — Recent agent decision & tool-call activity log (PII-redacted).

### Operations (`apps/operations`)
- `GET /api/v1/operations/escalations/` — List escalated/unresolved conversations requiring Gurugram NDR desk review.
- `POST /api/v1/operations/conversations/{id}/takeover/` — Take over a conversation for human handling.
- `POST /api/v1/operations/conversations/{id}/release/` — Hand conversation back to the AI agent (if not opted-out or terminal).
- `POST /api/v1/operations/conversations/{id}/resolve/` — Close or resolve a conversation with an audit note.

### Analytics (`apps/analytics`)
- `GET /api/v1/analytics/summary/` — Live database KPIs: total NDRs, rescued shipments, RTO count, opt-outs, escalations, estimated freight savings (INR 150–200 per rescued shipment), median resolution time, and cost per rescued shipment.
