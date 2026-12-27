# Real-World Business Model — Dellivery Rescue AI

> Grounded directly in the metrics and constraints from `pilot-pack/client_brief.md` and `pilot-pack/kickoff_transcript.md`.

## 1. Customer Problem & Financial Pain

- **First-attempt failure rate:** ~18% of Cash-on-Delivery (COD) shipments trigger an NDR.
- **Current manual process:** 40-person NDR desk in Gurugram calling from spreadsheets reaches only ~35% of customers, often too late (after RTO is initiated).
- **Direct cost of failure:** Each Return-to-Origin (RTO) costs the D2C brand **₹150–₹200** in two-way freight, driving brand churn.

## 2. Target Pilot KPIs (4-Week Horizon)

| Metric | Baseline | Target |
| --- | --- | --- |
| RTO rate on pilot brands | 31% | **< 24%** |
| Re-attempt success rate | ~35% reached | **> 70%** |
| Median time to resolve | Hours / days | **< 2 hours** (outreach < 30 min) |
| Rescue unit cost (AI + messaging) | Manual desk | **≤ ₹10 / rescued shipment** |

## 3. Unit Economics & Revenue Model

- **Value created per rescued shipment:** ₹150–₹200 avoided RTO freight.
- **Cost budget per rescued shipment:** ≤ ₹10 (AI inference tracked in real time via `llm.py` + `AnalyticsSummaryView`).
- **Recommended Commercial Pricing (B2B SaaS + Outcome):**
  - **Base Platform Fee:** Monthly per-brand or per-workspace license for the Operations Console, TMS sync, audit logs, and SLA monitoring.
  - **Outcome-Based Success Fee:** e.g. ₹15–₹25 per verified rescued shipment (still delivering **6×–13× ROI** against ₹150–₹200 RTO cost while keeping gross margin > 50% after WhatsApp BSP + AI costs).
- **Operational Leverage:** Keeps the Gurugram desk focused exclusively on high-value escalations (abusive users, unreplying customers after 1 reminder, denied orders, and complex address disputes) instead of repetitive calls.

## 4. Production Deployment Architecture

- **Backend API:** Render Web Service (`gunicorn config.wsgi:application`) + PostgreSQL (`DATABASE_URL`) + `whitenoise` static serving.
- **Scheduled Polling Worker:** Render Cron Job running `python manage.py poll_tms --status open --max-pages 5` (compensates for dropped webhooks; respects 30 req/min limit).
- **Frontend:** Vercel (`frontend/vercel.json` SPA routing) serving both Customer Portal (`/chat`) and Operations Console (`/ops`).
- **Security Controls:**
  - `TMS_WEBHOOK_SECRET` HMAC-SHA256 verification on `POST /api/v1/tms/webhooks/ndr/`.
  - Mandatory PII redaction before external LLM prompts/logs.
  - `Idempotency-Key` enforcement on all TMS write calls.
  - Immediate `STOP` opt-out enforcement blocking all outbound channels.
