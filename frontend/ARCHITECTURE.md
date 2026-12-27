# Frontend Architecture — Dellivery Rescue AI

> Planned architecture prepared before UI implementation. No npm packages or UI components have been created yet.

## Stack

- **Framework:** React + TypeScript + Vite
- **Styling:** Tailwind CSS
- **Icons:** Lucide React
- **API Integration:** Dedicated typed client in `src/services/` connected directly to the Django REST backend (`/api/v1/`). No fake buttons or fabricated success states.

## Design Direction

- **Tone:** Premium enterprise logistics SaaS — clean, modern, minimal, high-clarity operational UI.
- **Palette:** Light theme anchored in **navy** (primary chrome/headings), **teal** (positive/rescue/WhatsApp accent), and **neutrals** (surfaces, borders, secondary text).
- **Layout:** Responsive desktop and mobile layouts for both experiences.
- **Data Integrity:** Realistic sample data only when imported from `pilot-pack/` or clearly labeled as demo data.

## Two Separate Application Areas

Equal importance is given to both experiences so evaluators can trigger an NDR event, interact with the AI as a customer, and immediately see the resolution reflected in the Operations Console.

### 1. Customer Portal (`/chat`, `/chat/:conversationId`)
- **Layout:** `layouts/CustomerLayout.tsx` (WhatsApp-inspired full-height chat shell, mobile-first and centered cleanly on desktop).
- **Planned Pages (`src/pages/customer/`):**
  - `CustomerChatPage.tsx` — Live multilingual WhatsApp-style messaging (`en`, `hi`, `hinglish`, `ta`) with structured quick actions for:
    - Delivery rescheduling (date picker restricted to today to +3 days IST, Sundays disabled; `morning` / `afternoon` / `evening` slots).
    - Address correction (house number/line1, landmark, 6-digit pincode with live validation feedback).
    - COD confirmation & prepaid payment-link presentation (zero discount promises).
    - One-tap / keyword `STOP` opt-out with immediate lock state preventing further outbound messages.
- **Planned Components (`src/components/customer/`):**
  - `ChatHeader.tsx` — Brand/AWB summary, language indicator, opt-out badge.
  - `MessageBubble.tsx` — Customer, AI agent, NDR desk, and reminder bubbles with timestamps.
  - `RescheduleCard.tsx` — Interactive slot and valid IST date selector.
  - `AddressCorrectionCard.tsx` — Structured line1, landmark, and pincode form.
  - `PrepaidLinkCard.tsx` — COD-to-prepaid confirmation and payment-link display.
  - `ChatComposer.tsx` — Text input, send button, and quick-action triggers (disabled when opted out).

### 2. Operations Console (`/ops/*`)
- **Layout:** `layouts/OperationsLayout.tsx` (sidebar navigation + top utility bar in navy/teal/neutral theme).
- **Planned Pages (`src/pages/operations/`):**
  - `DashboardOverviewPage.tsx` (`/ops`) — KPI cards (`Total NDRs`, `Rescued Shipments`, `Pending Cases`, `Escalated Cases`, `Estimated RTO Savings`, `Cost / Rescued Shipment vs INR 10 target`) and live recovery charts.
  - `ShipmentsPage.tsx` (`/ops/shipments`) — Searchable, filterable NDR & shipment management table (`status`, `reason_code`, `language`, `awb`), plus pilot-pack import / TMS poll triggers.
  - `ShipmentDetailPage.tsx` (`/ops/shipments/:awb`) — Individual shipment timeline, NDR reason, address/pincode status, linked conversation, and TMS call log entries.
  - `ConversationsMonitorPage.tsx` (`/ops/conversations`) — Live conversation viewer with language filter, `STOP` opt-out indicator, reminder count, and human takeover/release controls.
  - `EscalationsPage.tsx` (`/ops/escalations`) — Dedicated queue for unresolved, abusive, non-response (post-1-reminder), and human-takeover cases with resolve notes.
  - `AgentActivityPage.tsx` (`/ops/agent-activity`) — PII-redacted AI decision audit log (intent, language, confidence, tool name, success/failure, cost INR).
  - `AnalyticsPage.tsx` (`/ops/analytics`) — Recovery metrics, RTO reduction progress vs 24% target, INR 150–200 freight savings band, and median resolution time.
- **Planned Components (`src/components/operations/`):**
  - `KpiCard.tsx`, `StatusBadge.tsx`, `LanguageBadge.tsx`, `ShipmentsTable.tsx`, `FilterBar.tsx`, `TakeoverBanner.tsx`, `ActivityFeed.tsx`, `RecoveryChart.tsx`.

## Folder Structure

```text
frontend/
├── public/
├── src/
│   ├── components/
│   │   ├── common/       # Shared Button, Card, Modal, EmptyState, ErrorBanner, Spinner
│   │   ├── customer/     # WhatsApp-inspired chat widgets & interactive cards
│   │   └── operations/   # Tables, KPI cards, badges, takeover & monitoring widgets
│   ├── pages/
│   │   ├── customer/     # Customer Portal pages
│   │   └── operations/   # Operations Console pages
│   ├── layouts/          # CustomerLayout & OperationsLayout
│   ├── hooks/            # Reusable hooks (polling, filters, conversation state)
│   ├── services/         # Typed API client wrappers for /api/v1/*
│   ├── types/            # TypeScript interfaces matching Django DRF serializers
│   └── utils/            # Date/IST helpers, currency (INR), status label formatters
├── ARCHITECTURE.md
└── README.md
```

## Planned Backend API Bindings

| Frontend Area | Django Backend Endpoint |
| --- | --- |
| Overview & Analytics | `GET /api/v1/analytics/summary/` |
| Shipments Table & Detail | `GET /api/v1/shipments/`, `GET /api/v1/shipments/{awb}/` |
| Pilot Pack Import / TMS Poll | `POST /api/v1/shipments/import-local/`, `POST /api/v1/tms/poll/` |
| Customer & Monitor Chat | `GET /api/v1/conversations/`, `GET /api/v1/conversations/{id}/`, `POST /api/v1/conversations/{id}/messages/`, `POST /api/v1/conversations/{id}/reminder/` |
| AI Turn Processing & Activity | `POST /api/v1/agent/process/{conversation_id}/`, `GET /api/v1/agent/activity/` |
| Escalation & Takeover | `GET /api/v1/operations/escalations/`, `POST /api/v1/operations/conversations/{id}/takeover/`, `release/`, `resolve/` |
| TMS Call Audit | `GET /api/v1/tms/logs/` |
