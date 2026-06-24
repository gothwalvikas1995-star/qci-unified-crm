# QCI Unified CRM — Deployable MVP

A working, full-stack enterprise CRM prototype for the Quality Council of India, built to be extended into a production system. Inspired by Salesforce, Zoho, Freshworks, HubSpot and Dynamics, scoped to QCI's multi-board reality (NABH, NABL, NABCB, NABET, ZED).

This is **running software**, not a document: a REST API, a relational data model with seeded demo data, role-based access with board scoping, a transparent lead-scoring engine, and a React single-page app with dashboards, tables, a drag-and-drop pipeline, and an account 360° view.

---

## Quick start

Requires **Node.js >= 22.5** (uses the built-in `node:sqlite` — no native build step, no database server to install).

```bash
# 1. API + database
cd server
npm install
npm run seed          # creates qci_crm.db and loads demo data
npm start             # API on http://localhost:4000

# 2. Frontend (in a second terminal, for live dev)
cd client
npm install
npm run dev           # Vite dev server on http://localhost:5173 (proxies /api)
```

Open http://localhost:5173 (dev) and sign in.

### One-process production mode
```bash
cd client && npm install && npm run build   # outputs client/dist
cd ../server && npm install && npm run seed && npm start
# open http://localhost:4000  — the API also serves the built SPA
```

### Demo accounts (password: `qci123`)
| Email | Role | Sees |
|---|---|---|
| admin@qci.org | Super Admin | all boards |
| crmadmin@qci.org | CRM Admin | all boards |
| rajesh.head@qci.org | Business Head | all boards |
| anjali.nabh@qci.org | Vertical Head | NABH only |
| suresh.nabl@qci.org | Vertical Head | NABL only |
| amit.sales@qci.org | Sales Executive | NABH only |

Signing in as a board-scoped user automatically filters every list, the dashboard, and the pipeline to that board — this is enforced server-side, not just hidden in the UI.

---

## What's implemented

**Core CRM** — Leads (full lifecycle + scoring), Contacts, Accounts (with 360° drawer: linked contacts + opportunities), Opportunities (drag-and-drop kanban pipeline with weighted probability).

**Engagement** — Campaigns (open rate, CPL), Tasks (calls/meetings/visits/assessments), Support tickets (L1/L2/L3, channel, status workflow).

**Intelligence** — Dashboard with KPIs (conversion, weighted forecast, pipeline value), lead funnel, leads-by-source, opportunity-value-by-stage, recent activity feed, by-board breakdown.

**Platform** — JWT auth, bcrypt password hashing, role + board-scoped RBAC, transparent lead-scoring engine (demographic + behavioral + source weighting), activity logging.

---

## Architecture

```
qci-crm/
├── server/                 Node + Express API
│   ├── db.js               schema + node:sqlite connection
│   ├── seed.js             realistic QCI demo data (5 boards, 50 accounts, 120 leads…)
│   ├── index.js            auth, RBAC, REST endpoints, metrics, static SPA serving
│   └── qci_crm.db          created by `npm run seed`
└── client/                 React + Vite + Recharts SPA
    └── src/
        ├── api.js          fetch wrapper with token handling
        ├── App.jsx         login, layout, board switcher, routing
        ├── views.jsx       all module views
        ├── ui.jsx          shared components (badges, score bar, modal, hooks)
        └── styles.css      design system
```

**Stack:** Node 22 / Express / node:sqlite (zero-dependency SQLite) on the backend; React 18 / Vite / Recharts on the frontend. SQLite is used for instant setup — see "Path to production" to swap in PostgreSQL.

### Data model (core tables)
`boards · users · accounts · contacts · leads · opportunities · tasks · tickets · campaigns · activities`

Board isolation is implemented via a `board_id` foreign key on every record plus a `boardScope()` guard applied to every query for non-global roles.

### Lead scoring
`server/index.js → computeScore()` combines a demographic weight (org/industry type), data-completeness signals (email/mobile/org present), and a source/behavioral weight (Event and Referral score highest). Fully transparent and easy to replace with an ML model later.

---

## API reference (selected)

All endpoints except `/api/auth/login` require `Authorization: Bearer <token>`.

```
POST   /api/auth/login            { email, password } → { token, user }
GET    /api/me
GET    /api/boards
GET    /api/users
GET    /api/metrics?board=nabl    dashboard aggregates (board-scoped)
GET    /api/activities

GET    /api/leads?q=&stage=&board=
POST   /api/leads                 auto-scores on create
PATCH  /api/leads/:id             logs stage changes
DELETE /api/leads/:id

GET/POST/PATCH        /api/contacts
GET/POST/PATCH        /api/accounts        GET /api/accounts/:id → 360° (contacts+opps)
GET/POST/PATCH        /api/opportunities   probability auto-set from stage
GET/POST/PATCH        /api/tasks
GET/POST/PATCH        /api/tickets
GET                   /api/campaigns
```

---

## Path to production

This MVP is deliberately runnable in minutes. To harden for production:

1. **Database** — swap `node:sqlite` for PostgreSQL. The schema in `db.js` is standard SQL; move it to a migration tool (Prisma / Knex) and point a connection pool at a managed Postgres (DPDP-compliant, India region).
2. **Auth** — replace the dev JWT secret with an env-managed secret; add refresh tokens, SSO (SAML/OIDC) and MFA per Module 21 of the architecture.
3. **Field/record-level security** — the role matrix is enforced at board level; extend `boardScope()` into a policy layer for field- and record-level rules.
4. **Channels** — wire the real connectors (WhatsApp Business API, email/SMS gateways, web form SDK, social lead-ad webhooks) into `POST /api/leads`.
5. **Audit & compliance** — the `activities` table is the seed of an audit log; add immutable logging, retention and consent tracking for DPDP/CERT-In.
6. **Scale** — containerize (a `Dockerfile` is included), add a reverse proxy, and split read-heavy analytics onto a reporting replica.

---

## Reset the database
```bash
cd server && rm -f qci_crm.db* && npm run seed
```
