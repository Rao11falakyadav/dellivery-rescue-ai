# Dellivery Rescue AI

**Challenge:** India AI Open Round 2 — Dellivery NDR Rescue: Save Failed Deliveries on WhatsApp

## Overview

Dellivery Rescue AI is a multilingual, agentic NDR (Non-Delivery Report) rescue platform designed to contact customers within 30 minutes of a failed COD delivery attempt, propose recoverable resolutions (rescheduling, address correction, COD-to-prepaid conversion), safely submit enabled actions to the TMS with idempotency, and provide an operations dashboard with human takeover and cost/ROI analytics. Demo proposals are explicitly simulated; only a successful remote response is TMS-confirmed.

## Repository Structure

```text
Dellivery-Rescue-AI/
├── backend/
│   ├── config/
│   ├── apps/
│   │   ├── shipments/
│   │   ├── tms/
│   │   ├── agent/
│   │   ├── conversations/
│   │   ├── analytics/
│   │   └── operations/
│   ├── tests/
│   ├── requirements.txt
│   └── .env.example
├── frontend/
├── pilot-pack/
├── docs/
│   ├── ARCHITECTURE.md
│   ├── API_DOCUMENTATION.md
│   ├── AI_AGENT_DESIGN.md
│   └── EVALUATION_STRATEGY.md
├── README.md
├── ARCHITECTURE.md
└── .gitignore
```

## Technology Decisions

- **Backend:** Python, Django, Django REST Framework
- **Frontend:** React, TypeScript, Vite
- **Styling:** Tailwind CSS, Lucide icons
- **Database:** PostgreSQL (SQLite allowed for initial local development)
- **AI:** Modular Python agent with structured outputs and tool calling
- **Deployment:** Render (backend) + Vercel (frontend)

## Pilot Pack

The original Dellivery pilot pack (v1.1) is extracted into [`pilot-pack/`](pilot-pack/) without modification:

- `README.md` — Pilot overview and TMS sandbox URL
- `client_brief.md` — Operational goals, constraints, and 4-week success targets
- `kickoff_transcript.md` — Engineering and ops requirements from the kick-off call
- `ndr_events.jsonl` — 2,000 NDR events
- `sample_conversations.jsonl` — 300 multilingual customer conversations with gold outcomes

## Key Constraints & Engineering Rules

- Do not invent TMS API endpoints or credentials; inspect the live TMS docs at the URL listed in `pilot-pack/README.md`.
- Keep all secrets and API keys in environment variables (`.env`, never committed).
- Never send customer phone numbers or addresses to third-party AI logs.
- Enforce `Idempotency-Key` headers and retry handling on TMS writes to prevent double-booking re-attempts.
- Respect the TMS rate limit (30 requests/min per key) and handle HTTP 500s gracefully.
- Honor `STOP` opt-outs immediately via the TMS opt-out flow and never message opted-out customers again.
- Local/demo agent turns are marked **Demo / Simulated** and do not change the shipment's TMS-confirmed status. Only a successful remote TMS response marks a write as **TMS Confirmed**; failed and pending synchronization remain visible in operations.
- TMS webhooks require `TMS_WEBHOOK_SECRET` and a valid HMAC-SHA256 `X-TMS-Signature`; missing configuration and unsigned/invalid requests are rejected.
- Never promise refunds, discounts, or free delivery.
- Preserve `pilot-pack/` files unmodified.

## Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md)
- [docs/AI_AGENT_DESIGN.md](docs/AI_AGENT_DESIGN.md)
- [docs/EVALUATION_STRATEGY.md](docs/EVALUATION_STRATEGY.md)

## Status

Workspace initialized and pilot pack extracted. Awaiting approval to begin backend implementation.
