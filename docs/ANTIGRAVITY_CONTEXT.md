# BizzLab CRM — Permanent Project Context & Roadmap

Last updated: 30 December 2026

## 1. Product Identity

Product: BizzLab CRM

Definition:
Business Relationship & Project Management Platform.

Long-term vision:
Build a Business Operating System (BOS) for
businesses of different sizes.

BizzLab evolves beyond traditional CRM software
by integrating business relationships, project
operations, financial management, and business
intelligence into one platform.

Target market:
Businesses of different sizes.

Business model:
Multi-tenant SaaS.

## 2. Core Modules & Implementation Status

### Foundation & Multi-Tenant Workspace (Completed — Phases 1–5 & Phase 11)
- Authentication: registration, login, `/me`, session refresh with token rotation & reuse detection, logout, Argon2id password hashing, HttpOnly cookies, CSRF protection (`X-CSRF-Protection: 1` + `Origin`).
- Application Layout & Integration: responsive sidebar/drawer, header, workspace switcher, session lock & cross-tab sync, route-level lazy loading & Vite vendor code-splitting.
- Multi-tenant Workspaces & RBAC: `Owner`, `Admin`, `Member` roles, member management, last-owner protection, hashed invitations (`/invite#token=...`), server-side workspace isolation (`404` for non-members), frontend access resync (`access-sync.ts`), and Workspace Settings UI (`/settings`).

### CRM & Relationship Management (Completed — Phase 5.5, Phase 9 & Phase 10)
- Prospect CRUD, search, filtering (stage, category, owner), sorting, and URL-synced pagination.
- Configurable workspace pipeline stages (`open`, `won`, `lost`) with reorder, rename, delete + prospect migration, and backfill script.
- Configurable Prospect Business Categories (22 defaults starting with `General`, up to 50 per workspace) with RBAC, reorder, delete + migration, and backfill script.
- Prospect ownership and assignment (retaining former members until reassigned).
- Append-only audit activity timeline (`AuditLog`).
- Manual interaction notes (`note`, `call`, `meeting`, `email`) on Prospects and Projects.
- Real-time follow-up queue (`overdue`, `today`, `upcoming` in WIB/UTC+7) and quick completion.
- Persisted in-app notifications (`prospect.assigned`, `project.assigned`, `payment.recorded`) with unread & due follow-up badge in navigation.

### Project Management (Completed — Phase 6 & Phase 10)
- Convert Won prospects (`stage.type === 'won'`) into projects atomically, preserving `prospectId` with unique partial index preventing duplicate conversion (including after soft delete), smart-mapping matching category names (fallback `General`), and keeping projects independent of later prospect edits/deletes.
- Project CRUD, listing, search, filter (status, business category, contract type, owner), sort, detail page, and activity timeline.
- Contract types: `regular` and `pro_bono` (Pro Bono enforced server-side at `Rp0`).
- Configurable Project Business Categories (22 defaults starting with `General`, up to 50 per workspace) separate from contract type (`regular | pro_bono`).
- Configurable workspace project statuses (`active`, `completed`, `cancelled`) with defaults (`Planning`, `In Progress`, `Review`, `Completed`, `Cancelled`), reorder, delete + project migration, and backfill script.
- Project ownership and RBAC (`owner` & `admin` for deletion, custom status, and custom category management).

### Financial Management (Completed — Phase 7)
- Installment / staged payment recording per project (`label`, `amount`, `paidAt`, `method`, `notes`) with optimistic locking and soft-delete (void).
- Server-computed financial summary per project and workspace-wide (`/payments`): `totalProjectValue`, `totalPaid`, `totalOutstanding`, and automatic payment status (`unpaid`, `partial`, `paid`, `n_a`).
- Pro Bono projects strictly enforce `value = Rp0`, `paymentStatus = n_a`, `outstandingBalance = Rp0`, and reject payment recording (`409 PROJECT_PRO_BONO_NO_PAYMENT`).
- Financial integrity invariants: reject overpayment (`409 PAYMENT_EXCEEDS_PROJECT_VALUE`), reject lowering `project.value` below active `totalPaid` (`409 PROJECT_VALUE_BELOW_PAID`), and reject switching to `pro_bono` when active payments exist (`409 PROJECT_HAS_PAYMENTS_PRO_BONO`).
- RBAC: `owner` & `admin` can create/edit/delete payments; `member` is read-only.
- Payment events (`payment.created`, `payment.updated`, `payment.deleted`) are recorded in `AuditLog` and surfaced in project activity timelines.

### Reporting & Business Intelligence (Completed — Phase 8 & Phase 10)
- Live dashboard (`HomePage` `/`) backed by `GET /api/v1/workspaces/:workspaceId/reports/dashboard`.
- Real-time KPI snapshot cards (active prospects & value, active projects & Pro Bono count, total paid & collection rate, outstanding balance).
- Sales pipeline breakdown by stage and prospect category, win rate, and won-to-project conversion metrics.
- Project performance breakdown by status, business category, contract type (`regular` vs `pro_bono`), and payment status.
- Revenue & payment reports with period filtering (`30d`, `90d`, `12m`, `all`), monthly payment trend visualization, and payment method breakdown.
- Business activity summary counters and recent activity feed with direct links to active entities.
- Soft-deleted prospects, projects (including their payments), and voided payments are strictly excluded from all calculations.

## 3. Multi-Tenant & Engineering Architecture

Core principles:
- Users can belong to multiple workspaces; all business collections are scoped by `workspaceId`.
- Server-side authorization is mandatory (`authenticate` → `requireWorkspace` → `requireRole`).
- Never expose workspace existence to non-members (return `404 NOT_FOUND`).
- All write mutations run inside MongoDB transactions with `lockWorkspace(workspaceId, session)`, re-check `Membership` and `role` inside the lock, and write append-only `AuditLog` entries atomically.
- Entities use integer Rupiah (`IDR`), optimistic concurrency (`version` → `409 VERSION_CONFLICT`), soft delete (`deletedAt`), Zod `z.strictObject` input validation, `mongoose.trusted` for query operators, and explicit public response mappers.
- Frontend uses React + Vite + TypeScript (strict), React Router (lazy-loaded routes), TanStack Query with workspace-scoped keys (`['workspaces', workspaceId, ...]`), Zod runtime response validation, URL-synced filters, and semantic light-theme UI primitives.

## 4. Technology Stack

Frontend:
- React 19, Vite 8 (Rolldown code-splitting), TypeScript (strict)
- React Router, TanStack Query, Zod, Tailwind CSS, Lucide React
- GSAP, Lenis (public landing page motion & smooth scrolling)
- Vitest, oxlint

Backend:
- Node.js (ESM), Express 5, TypeScript (strict)
- MongoDB, Mongoose 9
- Zod, Argon2id, Pino, express-rate-limit, Helmet, Supertest, `node:test`

Do not introduce new dependencies without a clear engineering justification.

## 5. Security & Product Rules

Security priorities:
1. Authentication correctness.
2. Authorization correctness (backend-enforced RBAC).
3. Workspace isolation.
4. Strict input validation (`z.strictObject`).
5. Transactional data integrity & auditability.
6. Secure session & CSRF management.

Never trust frontend authorization.
Never expose password hashes, secrets, or tokens.
Never weaken security controls to make tests pass.
Never replace real API/database integration with mock data.

## 6. Current Development Position

Completed Phases:
- Phase 1–4.6: Auth Foundation, API Client, App Layout & Session Management.
- Phase 5: Multi-Tenant Workspace, Members, Invitations & RBAC.
- Phase 5.5: Prospects, Custom Pipeline Stages & Audit Log.
- Phase 6: Project Management, Custom Project Statuses & Won Prospect Conversion.
- Phase 7: Financial Management (Payments, Installments & Financial Integrity).
- Phase 8: Reporting & Business Intelligence Dashboard.
- Phase 9: Manual Interaction Notes, Follow-up Queue & In-App Notifications.
- Phase 10: Custom Business Categories (Prospect & Project) + Dashboard Category Breakdown.
- Phase 11: Production Hardening, Workspace Settings UI, Route Lazy-Loading/Code-Splitting & Frontend Tests.
- Phase 12: Data Export (CSV with formula-injection neutralization) & Printable Billing Summary / Payment Receipts.
- Phase 13 (V2 — Completed, commit `c36f655`): Brand Assets (`favicon.svg`, `public/brand/*`), Adaptive Root Entry (`RootEntry.tsx`), and Public Landing Page (`src/features/landing/` with GSAP + Lenis).
- Phase 14 (V2 — Completed, commit `62d9458`): Email Infrastructure (`ConsoleMailer` + `ResendMailer`), Mandatory Email Verification on Register (`POST /verify-email`, `#token=...`, resend cooldown, anti-enumeration & anti-squatting), Forgot/Reset Password (with full session revocation), and Workspace Invitation Emails.
- Phase 15 (V2 — Completed, commit `e096712`): Account Settings (`/account`: profile, change password, logout all devices), Brand Completion (logo in sidebar & printable billing/receipts + `og:image`), Account-Level Free vs Pro Plan & Entitlements Engine (`User.plan`, `Workspace.ownerId`, `PlanEvent`, server-side anti-race-condition limits, graceful downgrade, `admin:set-plan` & `db:backfill-plan-fields` CLIs), `/billing` manual upgrade flow, `UpgradeModal`, and Landing Page `PricingSection` (`#harga`).
- Phase 16 (V2 — Completed, commits `608eacb`, `1c78bb0`): Pro Theme System (`default`, `dark`, `pro` / Pro Studio) with server-side Pro gating (`PATCH /api/v1/auth/theme`) & graceful downgrade, CSP-safe zero-flicker init (`main.tsx`), print-safe light override, Landing Page light isolation, interactive 3-theme preview selector in `/account`, adaptive sidebar logo, Dashboard/Reports semantic color migration + proportional value-share bars, and synchronized soft semantic badges (`semantic-badges.ts`) across Dashboard, Prospects, Projects, and Payments for Dark & Pro themes.
- Phase 17 (V2 — Completed): Production Packaging & Same-Origin Serving (`SERVE_WEB=true` static serving with immutable asset cache & Express-5-safe SPA fallback, production Helmet CSP tuned for Google Fonts/GSAP/print, multi-stage `Dockerfile` on `node:22-bookworm-slim` non-root, `.dockerignore`, `railway.json` with `preDeployCommand` index creation & `/health/ready` healthcheck, `:prod` scripts, and GitHub Actions `docker` build validation job).

## 7. Upcoming Roadmap (V2 — Feature Maturity, Monetization & Production Deployment)

Detailed plan: [ROADMAP_V2.md](./ROADMAP_V2.md).

Active V2 sequence (target: `bizzlabcrm.com`, Railway Singapore, MongoDB Atlas Singapore, Resend, Account-level Free vs Pro Plan at Rp149.000/mo):
- Phase 18: Cloud Infrastructure & Deployment (`bizzlabcrm.com` DNS/Cloudflare, MongoDB Atlas, Resend SPF/DKIM/DMARC, Railway Staging → Production).
- Phase 19: Go-Live Verification & Ops Baseline (uptime monitoring, backup/restore, operations runbook, E2E smoke test).

### Roadmap V3 / Post-Live
- Automated Indonesian Payment Gateway integration (Midtrans / Xendit) wired into `billingService.setUserPlan(...)` + automated Resend invoices.
- Additional exclusive Pro themes & workspace custom branding on printed receipts.
- Outbound webhook notifications & automated follow-up reminder emails.
- Advanced forecasting and custom BI reports.

## 8. Git & Communication Workflow

GitHub repository:
https://github.com/bizzlabagency/bizzlab-crm (Private)

Rules:
- Never discard existing user changes.
- Never reset or force push without approval.
- Never commit or push without approval.
- Keep commits focused and merge feature branches into `main`.
- Always verify with typecheck, lint, build, automated tests, and browser checks before closing a phase.
- Never claim something is tested without evidence.

Communication:
- Use Bahasa Indonesia with the project owner.
- Be concise, technical, transparent, and practical.
