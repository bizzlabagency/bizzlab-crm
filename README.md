<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./public/brand/bizzlab-logo-white.png" />
    <source media="(prefers-color-scheme: light)" srcset="./public/brand/bizzlab-logo.png" />
    <img alt="BizzLab CRM Logo" src="./public/brand/bizzlab-logo.png" width="76" />
  </picture>

  <h1>BizzLab CRM</h1>

  <p>
    <strong>Multi-Tenant Business Relationship, Project Operations &amp; Installment Payment Platform</strong><br />
    Unifying client pipelines, project delivery, staged payments, and real-time business intelligence in one workspace.
  </p>

  <p>
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=000" alt="React 19" />
    <img src="https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=fff" alt="Vite 8" />
    <img src="https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=fff" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Express-5-000000?style=flat-square&logo=express&logoColor=fff" alt="Express 5" />
    <img src="https://img.shields.io/badge/MongoDB-8%20Replica%20Set-47A248?style=flat-square&logo=mongodb&logoColor=fff" alt="MongoDB 8" />
    <img src="https://img.shields.io/badge/Docker-Same--Origin-2496ED?style=flat-square&logo=docker&logoColor=fff" alt="Docker Ready" />
    <img src="https://img.shields.io/badge/Status-Phases%201--17%20Complete-4F46E5?style=flat-square" alt="Phases 1-17 Complete" />
  </p>

  <p>
    <a href="#overview">Overview</a> &nbsp;&middot;&nbsp;
    <a href="#product-showcase">Showcase</a> &nbsp;&middot;&nbsp;
    <a href="#core-capabilities">Capabilities</a> &nbsp;&middot;&nbsp;
    <a href="#architecture">Architecture</a> &nbsp;&middot;&nbsp;
    <a href="#security--data-integrity">Security</a> &nbsp;&middot;&nbsp;
    <a href="#quick-start">Quick Start</a> &nbsp;&middot;&nbsp;
    <a href="#production-deployment">Deployment</a> &nbsp;&middot;&nbsp;
    <a href="#roadmap">Roadmap</a>
  </p>
</div>

---

## Overview

**BizzLab CRM** is a multi-tenant SaaS platform designed for agencies, consultancies, studios, and service-based teams. Rather than splitting sales tracking, project execution, and installment billing across disconnected tools and spreadsheets, BizzLab connects the full client lifecycle inside a single transactional system:

```text
Prospect Pipeline ──▶ Atomic Won Conversion ──▶ Project Delivery ──▶ Installment Payments ──▶ Live BI Dashboard
```

Built with a security-first, same-origin architecture (`React 19` + `Express 5` + `MongoDB 8`), it enforces workspace isolation, RBAC, financial invariants, and account-level Free/Pro entitlements directly on the server.

---

## Product Showcase

<table>
  <tr>
    <td width="50%" align="center">
      <img src="./docs/screenshots/landing-hero.png" alt="BizzLab CRM Public Landing Page" />
      <br />
      <sub><strong>Public Landing Page</strong> &mdash; Adaptive root entry with GSAP + Lenis motion</sub>
    </td>
    <td width="50%" align="center">
      <img src="./docs/screenshots/dashboard-light.png" alt="Live BI Dashboard — Default Light Theme" />
      <br />
      <sub><strong>Live BI Dashboard (Light)</strong> &mdash; Pipeline, project, and collection KPIs</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="./docs/screenshots/dashboard-dark.png" alt="Live BI Dashboard — Dark Theme (Pro)" />
      <br />
      <sub><strong>Dark Theme (Pro)</strong> &mdash; Semantic tokens &amp; synchronized status badges</sub>
    </td>
    <td width="50%" align="center">
      <img src="./docs/screenshots/payments-overview.png" alt="Installment Payments & Collection Overview" />
      <br />
      <sub><strong>Installment Payments</strong> &mdash; Contract values, paid totals, balances &amp; CSV export</sub>
    </td>
  </tr>
</table>

---

## Core Capabilities

| Module | Highlights |
| :--- | :--- |
| **Multi-Tenant Workspaces & RBAC** | Multiple workspaces per user, `Owner` / `Admin` / `Member` roles, hashed email invitations (`/invite#token=...`), last-owner protection, and strict `404` tenant isolation. |
| **CRM & Sales Pipeline** | Prospect CRUD, search, multi-facet filtering, URL-synced pagination, configurable pipeline stages (`open` / `won` / `lost`) with reorder & safe migration, custom business categories, and append-only audit timelines. |
| **Project Management** | Atomic conversion from Won prospects (preventing duplicate conversion via unique partial index), `Regular` & `Pro Bono` (`Rp0`) contract types, configurable project statuses, and independent project lifecycle tracking. |
| **Financial & Installments** | Staged payment recording (`unpaid`, `partial`, `paid`, `n_a`), server-computed balances in integer IDR, strict overpayment & contract-lowering guards, voiding with audit logs, and printable billing summaries & receipts. |
| **Reporting & Live BI** | Real-time KPI snapshot cards, sales pipeline & win-rate breakdowns, project performance by status/category/contract type, monthly revenue trends (`30d` / `90d` / `12m` / `all`), and payment method distribution. |
| **Interactions & Notifications** | Manual activity logs (`note`, `call`, `meeting`, `email`), WIB-aware follow-up queues (`overdue` / `today` / `upcoming`), and persisted in-app notifications for assignments and recorded payments. |
| **Data Export & Print Docs** | UTF-8 CSV exports for prospects, projects, and payments with formula-injection neutralization, plus print-optimized light-mode billing summaries and payment receipts with brand headers. |
| **Email & Account Lifecycle** | Mandatory email verification on signup, forgot/reset password with full session revocation, workspace invitation emails (`ConsoleMailer` for dev/test, `ResendMailer` for production), `/account` settings, and Logout All Devices. |
| **Monetization & Themes** | Account-level **Free vs Pro** entitlement engine with transactional quota locking, graceful downgrade, `/billing` upgrade workflow, and 3-theme system (`Default Light`, `Dark`, `Pro Studio`). |

### Plan & Entitlement Matrix (Account-Level)

| Capability | Free Plan (`Rp0`) | Pro Plan (`Rp149,000/mo`) |
| :--- | :---: | :---: |
| **Owned Workspaces** | Up to **1** | **Unlimited** *(auto-Pro)* |
| **Invite Admins / Members to Own Workspace** | &mdash; | **Full team collaboration** |
| **Join Other Pro Workspaces via Invite** | Included | Included |
| **UI Themes** | Default (Light) only | **Light, Dark & Pro Studio** |
| **Custom Stages, Statuses & Categories** | Free rename; up to **+5** custom items | **Full** *(up to 50/workspace)* |
| **Prospects, Projects & Payments** | **Unlimited** | **Unlimited** |
| **CSV Export, Print Receipts & Live BI** | **Included** | **Included** |

> **Graceful Downgrade:** When a Pro subscription expires, existing workspaces, members, and records remain accessible and are never deleted; only actions exceeding Free quotas return `403 PLAN_LIMIT_EXCEEDED`, and UI themes revert to `default`.

---

## Architecture

BizzLab CRM is packaged as a **Single Same-Origin Docker Container** (`SERVE_WEB=true`). In production, Express serves `/api/v1/*`, `/health/*`, and the Vite static SPA (`dist/`) from one origin so `HttpOnly` + `SameSite=Lax` cookies work natively without cross-origin compromises.

```mermaid
flowchart LR
  User["Browser\n(React 19 SPA)"] -->|HTTPS| CF["Cloudflare DNS\n(bizzlabcrm.com)"]
  CF --> Container

  subgraph Container["Railway Container (Singapore · Same-Origin)"]
    Express["Express 5 Server\nHelmet CSP · CSRF · Rate Limit · Pino"]
    Static["Vite Production Build\n(/assets immutable · SPA fallback)"]
    API["REST API (/api/v1/*)\nZod · RBAC · Entitlements · Transactions"]
    Express --> Static
    Express --> API
  end

  API -->|Mongoose 9 · Replica Set Tx| Mongo[("MongoDB Atlas\nap-southeast-1")]
  API -->|HTTPS API| Resend["Resend\n(SPF · DKIM · DMARC)"]
```

### Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8 (Rolldown code-splitting), TypeScript (strict), React Router 8, TanStack Query 5, React Hook Form, Zod 4, Tailwind CSS 4, Lucide React, GSAP, Lenis |
| **Backend** | Node.js 22+ (ESM), Express 5, TypeScript (strict), MongoDB 8, Mongoose 9, Argon2id, Zod 4, Helmet 9, express-rate-limit, Pino structured logging |
| **Quality & Ops** | Vitest, `node:test`, Supertest, oxlint, GitHub Actions CI (`web` + `server` + `docker`), Multi-stage Docker (`node:22-bookworm-slim`), Railway |

---

## Security & Data Integrity

- **Authentication & Sessions:** Argon2id password hashing, `HttpOnly` + `SameSite=Lax` cookies, refresh token rotation with reuse detection, cross-tab session lock/sync, and full session revocation on password change or reset.
- **Email & Token Hygiene:** 32-byte random tokens stored as purpose-prefixed HMAC-SHA256 hashes with single-use enforcement and MongoDB TTL expiry; delivered via URL fragments (`#token=...`) to keep tokens out of server access logs and `Referer` headers; verified strictly via `POST` to prevent email-scanner consumption.
- **CSRF & Headers:** Double-layered `X-CSRF-Protection: 1` header + `Origin` validation, rate-limiting on auth and API endpoints, and production Helmet Content Security Policy tuned for fonts, motion, and print views.
- **Multi-Tenant Authorization:** Mandatory server-side `authenticate -> requireWorkspace -> requireRole` middleware chain; non-members always receive `404 NOT_FOUND` to prevent workspace ID enumeration.
- **Transactional Integrity:** Write mutations run inside MongoDB sessions with `lockWorkspace(workspaceId, session)`, re-verify membership/role inside the lock, use optimistic concurrency (`version` -> `409 VERSION_CONFLICT`), enforce integer IDR & Pro Bono financial invariants, and write append-only `AuditLog` entries atomically.
- **Input & Export Safety:** Strict `z.strictObject` payload validation, `mongoose.trusted` operator discipline, explicit public response mappers, and CSV formula-injection neutralization.

<details>
<summary><strong>Repository Structure</strong></summary>

```text
.
├── public/                     # Favicon & official brand assets (light/dark logos)
├── src/                        # React 19 + Vite frontend SPA
│   ├── app/                    # Router, providers, Adaptive RootEntry
│   ├── components/             # Shared UI primitives & layout building blocks
│   ├── features/               # Domain modules: auth, billing, categories, exports,
│   │                           # interactions, landing, notifications, payments,
│   │                           # projects, prospects, reports, workspace
│   ├── layouts/                # AppLayout (sidebar/drawer) & AuthLayout
│   ├── lib/                    # API client, access-sync, formatters, semantic badges
│   └── styles/                 # Global CSS & 3-theme semantic token system
├── tests/                      # Frontend integration tests
├── server/                     # Express 5 + Mongoose 9 backend API
│   ├── src/                    # config, db, middleware, models, routes, schemas, services, utils
│   ├── scripts/                # Operational CLIs (indexes, set-plan, backfills, dev reset)
│   └── test/                   # Backend unit & Supertest integration suites
├── docs/                       # Roadmap, Operations Runbook, Context & curated screenshots
├── .github/workflows/ci.yml    # Automated CI: web, server (MongoDB replica set), & docker build
├── Dockerfile                  # Multi-stage production build (non-root, SERVE_WEB=true)
└── railway.json                # Railway deploy config (preDeploy indexes & /health/ready)
```

</details>

---

## Quick Start

### Prerequisites

- **Node.js** `>= 22.22.0`
- **MongoDB 8+** running as a **Replica Set** (`rs0`, required for multi-document transactions)

> If your local MongoDB instance is standalone, add the block below to `mongod.cfg`, restart the MongoDB service, and run `mongosh --eval "rs.initiate()"` once:
> ```yaml
> replication:
>   replSetName: rs0
> ```

### 1. Install & Configure Environment

**Windows (PowerShell):**

```powershell
# Frontend dependencies & env
npm ci
Copy-Item .env.example .env.local

# Backend dependencies & env
cd server
npm ci
Copy-Item .env.example .env

# Generate a 48-byte SESSION_SECRET and paste it into server/.env
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

**macOS / Linux (Bash):**

```bash
npm ci && cp .env.example .env.local
cd server && npm ci && cp .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

> Paste the generated secret into `SESSION_SECRET` inside `server/.env`. In development (`MAIL_PROVIDER=console`), verification, password reset, and invite links are printed directly in the server console.

### 2. Run Locally

Open two terminals from the repository root:

```bash
# Terminal 1 — Backend API (http://localhost:4000)
cd server && npm run dev

# Terminal 2 — Frontend Web App (http://localhost:5173)
npm run dev
```

### 3. Verify (Lint, Typecheck, Tests & Build)

```bash
# Frontend (from root)
npm run lint
npm test
npm run build

# Backend (from server/ — uses local MongoDB database `bizzlab_test`)
cd server
npm run typecheck
npm run build
node --test --test-concurrency=1
```

<details>
<summary><strong>Environment Variables Reference</strong></summary>

**Frontend (`.env.local`)** — *all `VITE_*` values are bundled client-side; never place secrets here.*

| Variable | Default | Description |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | `/api/v1` | API base path used by the web client |
| `API_PROXY_TARGET` | `http://127.0.0.1:4000` | Vite dev server proxy target for `/api` |
| `VITE_BILLING_WHATSAPP` | *(empty)* | Optional WhatsApp number (`628...`) for manual Pro upgrade CTA |
| `VITE_BILLING_EMAIL` | `billing@bizzlabcrm.com` | Fallback email contact for manual Pro upgrades |

**Backend (`server/.env`)**

| Variable | Default | Description |
| :--- | :--- | :--- |
| `NODE_ENV` | `development` | `development`, `test`, or `production` |
| `PORT` | `4000` | HTTP server listen port |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/bizzlab` | MongoDB Replica Set connection string |
| `SESSION_SECRET` | *(required)* | Cryptographic secret (`48+` random bytes) for tokens & sessions |
| `CORS_ORIGINS` | `http://localhost:5173` | Comma-separated allowed origins |
| `APP_PUBLIC_URL` | `http://localhost:5173` | Public base URL embedded in transactional email links |
| `TRUST_PROXY` | `0` | Number of reverse proxies in front of Express (`1` on Railway, `2` behind Cloudflare proxy) |
| `MAIL_PROVIDER` | `console` | `console` (dev/test) or `resend` (production HTTPS API) |
| `RESEND_API_KEY` | *(empty)* | Required when `MAIL_PROVIDER=resend` |
| `MAIL_FROM` | `BizzLab CRM <no-reply@mail.bizzlabcrm.com>` | Verified sender address for transactional emails |
| `SERVE_WEB` | `false` | Set `true` in production containers to serve `dist/` same-origin |

See [`.env.example`](./.env.example) and [`server/.env.example`](./server/.env.example) for the complete list including rate-limit and TTL controls.

</details>

<details>
<summary><strong>CLI Maintenance & Admin Scripts</strong></summary>

Run from the `server/` directory (append `:prod` variants when running prebuilt JS in production containers):

| Command | Purpose |
| :--- | :--- |
| `npm run db:indexes` | Synchronize all MongoDB indexes (required in production where `autoIndex` is disabled) |
| `npm run admin:set-plan -- user@domain.com pro --days=30` | Grant/extend Pro plan or downgrade to `free` with `PlanEvent` audit trail |
| `npm run dev:reset-password -- user@domain.com` | Hidden-input local dev password reset (revokes all sessions; blocked outside dev/local DB) |
| `npm run db:backfill-stages` | Backfill default pipeline stages for legacy workspaces |
| `npm run db:backfill-project-statuses` | Backfill default project statuses for legacy workspaces |
| `npm run db:backfill-categories` | Backfill default prospect & project business categories |
| `npm run db:backfill-plan-fields` | Backfill `Workspace.ownerId` & default item flags for entitlement tracking |

</details>

---

## Production Deployment

Production packaging is defined in [`Dockerfile`](./Dockerfile) (multi-stage `node:22-bookworm-slim`, non-root `node` user, built-in `HEALTHCHECK` on `/health/ready`) and [`railway.json`](./railway.json) (`preDeployCommand` index creation + `/health/ready` healthcheck).

### Local Docker Dry-Run

```bash
# Build production image
docker build -t bizzlab-crm:local .

# Run same-origin container against a local MongoDB replica set
docker run --rm -p 4000:4000 \
  -e NODE_ENV=production \
  -e SERVE_WEB=true \
  -e MONGODB_URI="mongodb://host.docker.internal:27017/bizzlab" \
  -e SESSION_SECRET="<48-byte-secret>" \
  -e CORS_ORIGINS="http://localhost:4000" \
  -e APP_PUBLIC_URL="http://localhost:4000" \
  -e MAIL_PROVIDER="console" \
  bizzlab-crm:local
```

### Health Endpoints

- `GET /health/live` &mdash; Process liveness probe (`200 {"status":"ok"}`)
- `GET /health/ready` &mdash; Readiness probe including MongoDB connectivity ping (`200` or `503`)

For full Cloudflare DNS, MongoDB Atlas, Resend SPF/DKIM/DMARC, Railway deployment, manual plan activation, and backup/restore procedures, see the **[Production Operations Runbook](./docs/OPERATIONS_RUNBOOK.md)**.

---

## Roadmap

| Milestone | Scope | Status |
| :--- | :--- | :---: |
| **V1 (Phases 1–12)** | Auth, Multi-Tenant RBAC, CRM Pipeline, Projects, Staged Payments, BI Dashboard, Follow-ups, Categories, CSV & Print Docs | Completed |
| **V2 Product (Phases 13–17)** | Public Landing Page, Email Lifecycle (Resend), Account Settings, Free/Pro Entitlements, 3-Theme System, Production Docker Packaging & Security Hardening | Completed |
| **V2 Launch (Phases 18–19)** | Cloud Deployment (`bizzlabcrm.com` on Railway + MongoDB Atlas + Resend), Uptime Monitoring, Backup/Restore Drill & Go-Live Smoke Tests | Next |
| **V3 (Post-Live)** | Automated Indonesian Payment Gateway (Midtrans / Xendit), Custom Print Branding, Internal Billing Panel, Follow-up Email Reminders & Webhooks | Planned |

### Documentation Index

- [Roadmap V2](./docs/ROADMAP_V2.md) &mdash; Detailed V2 phase breakdown, pricing rules, and V3 direction
- [Production Operations Runbook](./docs/OPERATIONS_RUNBOOK.md) &mdash; Go-live checklist, Railway SSH plan commands, backups, and incident recovery
- [Project Context & Architecture](./docs/ANTIGRAVITY_CONTEXT.md) &mdash; Permanent engineering principles and module status

---

<div align="center">
  <sub>Built by <strong>BizzLab Digital &amp; Solutions</strong> &middot; Proprietary Software</sub>
</div>
