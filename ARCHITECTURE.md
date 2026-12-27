# Dellivery Rescue AI — Architecture

> High-level root reference. Detailed module design lives in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Goals (from `pilot-pack/client_brief.md`)

- Reach NDR customers within 30 minutes of a failed delivery attempt on chat, in their language (English, Hindi, Hinglish, Tamil).
- Resolve recoverable failures: reschedule delivery slot, correct address (house number, landmark, validated pincode), or switch COD to prepaid payment link.
- Write verified outcomes back to the TMS safely so the courier app reflects the next run.
- Provide the Gurugram NDR desk with full visibility, conversation history, and human takeover.
- Target 4-week metrics: RTO rate down from 31% to < 24%, re-attempt success > 70%, median resolution time < 2 hours, and rescue cost <= INR 10/shipment.

## High-Level System Components

1. **Backend (`backend/`)** — Django + DRF modular monolith:
   - `config/` — Django project settings, URLs, WSGI/ASGI.
   - `apps/tms/` — TMS sandbox client, polling worker, webhook ingestion, rate limiting (30 req/min), retries, and `Idempotency-Key` enforcement.
   - `apps/shipments/` — NDR event records, shipment state machine, re-attempt scheduling rules (today to +3 days, no Sundays; morning/afternoon/evening).
   - `apps/conversations/` — Multilingual WhatsApp-style conversation threads, message history, single-reminder policy, and `STOP` opt-out tracking.
   - `apps/agent/` — PII-safe AI agent pipeline (redaction/tokenization, intent/reason classification, structured outputs, tool calling, guardrails against forbidden promises).
   - `apps/operations/` — Human escalation queue, agent takeover/release controls, desk notes, and audit trail.
   - `apps/analytics/` — Rescued shipments, RTO reduction estimates, INR 150–200 freight savings calculations, and AI cost per rescued shipment.
   - `tests/` — Business-rule, idempotency, PII-redaction, opt-out, and agent evaluation tests.
2. **Frontend (`frontend/`)** — React + TypeScript + Vite + Tailwind CSS + Lucide icons:
   - Operations dashboard, NDR inbox, WhatsApp-inspired customer chat view, human takeover UI, agent activity log, and analytics view.
3. **Dataset (`pilot-pack/`)** — Read-only pilot brief, transcript, 2,000 NDR events, and 300 gold-labeled evaluation conversations.

## TMS execution states and demo mode

Agent turns run with `execute_tms=false` by default. They still classify customer intent and show the proposed resolution in chat and the operations activity log, but mark it **Demo / Simulated** and leave shipment resolution status unchanged. With TMS execution enabled, writes move through submitted and become **TMS Confirmed** only after the client receives a successful remote response; errors are marked **TMS Failed**. Pending is the initial state. These labels are separate from the shipment's operational status. Local STOP suppression is immediate even if remote opt-out synchronization fails; the TMS execution state records that synchronization outcome.

TMS webhooks fail closed: `TMS_WEBHOOK_SECRET` must be configured and `X-TMS-Signature` must match the HMAC-SHA256 of the raw request body. No development bypass is provided.

## Deployment

- Backend: Render
- Frontend: Vercel
- Database: PostgreSQL (SQLite allowed for initial local development)
