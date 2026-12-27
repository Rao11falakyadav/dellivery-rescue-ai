# Detailed Architecture

> Placeholder prepared before implementation. To be updated as backend and frontend modules are built.

## 1. Component Boundaries

| App | Responsibility |
| --- | --- |
| `apps/shipments` | NDR events, shipment status lifecycle, delivery slot validation (today to +3 days, no Sundays; `morning`, `afternoon`, `evening`). |
| `apps/tms` | TMS sandbox adapter: paginated polling (50/page), webhook receiver (backup for polling since webhooks can drop events), 30 req/min throttling, HTTP 500 retry with backoff, `Idempotency-Key` header on writes, pincode validation before address updates, opt-out write-back. |
| `apps/agent` | Modular Python AI agent with structured outputs, tool calling, multilingual support (English, Hindi, Hinglish, Tamil), PII redaction before external LLM calls, and policy guardrails. |
| `apps/conversations` | Conversation threads, ordered customer/agent/desk messages, single-reminder state, `STOP` opt-out enforcement, and WhatsApp-inspired UI payload formatting. |
| `apps/operations` | Human escalation queue, desk takeover/handback, abusive-customer polite close, unresolved / non-response escalation, and audit log. |
| `apps/analytics` | Rescued vs. RTO metrics, estimated freight savings (INR 150–200 per avoided RTO), resolution time, and cost per rescued shipment (target <= INR 10). |

## 2. Core Data Flow (Planned)

1. **Ingest:** Poll TMS NDR feed (primary) + accept webhooks (supplemental). Deduplicate by NDR ID.
2. **Gate:** Skip opted-out customers and terminal shipments.
3. **Redacted AI Turn:** Strip/tokenize customer phone numbers and raw addresses before calling any external LLM provider.
4. **Tool Execution:** Validate inputs (date/slot rules, pincode check) before invoking TMS write operations with a deterministic `Idempotency-Key`.
5. **Write-back & Escalation:** Record TMS response verbatim; retry transient 500s safely; escalate failures, "never ordered" confirmations, abusive turns, or single-reminder timeouts to `operations`.
6. **Observability:** Track agent decisions, tool calls, latency, token cost, and desk overrides without exposing raw PII in external AI logs.

## 3. Frontend Architecture (Mandatory First-Class App)

Located in `frontend/` using **React + TypeScript + Vite + Tailwind CSS + Lucide React** (light theme: navy, teal, neutrals). Detailed layout and page plan live in [frontend/ARCHITECTURE.md](../frontend/ARCHITECTURE.md).

Two separate application areas:
1. **Customer Portal (`/chat`)** — WhatsApp-inspired responsive chat supporting English, Hindi, Hinglish, and Tamil, interactive rescheduling, address correction, COD-to-prepaid links, and `STOP` opt-out.
2. **Operations Console (`/ops`)** — Enterprise logistics dashboard with NDR table, filters, shipment details, conversation viewer, human escalation/takeover, PII-redacted AI activity monitoring, and RTO savings analytics.

## 4. Open Design Decisions (Confirm Before Implementation)

- Exact TMS sandbox request/response schemas and endpoint paths (must be read from the live docs at `https://d2fx6o52qv8n2b.cloudfront.net/`).
- AI provider selection and structured output library.
- Background polling mechanism on Render (scheduled worker vs. cron vs. management command).
