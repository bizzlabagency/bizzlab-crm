
# BizzLab CRM — Permanent Project Context

Last updated: 29 December 2026

## 1. Product Identity

Product: BizzLab CRM

Definition:
Business Relationship & Project Management Platform.

Long-term vision:
Build a Business Operating System (BOS) for
businesses of different sizes.

BizzLab is intended to evolve beyond traditional
CRM software by integrating business relationships,
project operations, financial management, and
business intelligence into one platform.

Target market:
Businesses of different sizes.

Business model:
Multi-tenant SaaS.

## 2. Product Vision & Core Modules

### CRM & Relationship Management
- Prospect and lead management.
- Customizable sales pipeline.
- Prospect ownership and assignment.
- Activities and interaction history.
- Follow-up scheduling.
- Notifications.

### Project Management
- Convert won prospects into projects.
- Project value tracking.
- Project status management.
- Project ownership.
- Project progress tracking.

### Financial Management
- Project payment tracking.
- Installment management.
- Outstanding balance tracking.
- Payment history.
- Financial summaries.

### Reporting & Business Intelligence
- Sales pipeline reporting.
- Project performance.
- Revenue and payment reports.
- Business activity insights.

These modules represent the product direction.
Do not assume every feature is already implemented.

## 3. Multi-Tenant Architecture

BizzLab CRM is designed as a multi-tenant SaaS.

Core principles:
- Users can belong to multiple workspaces.
- Each workspace has isolated business data.
- Workspace membership determines access.
- Authorization must be enforced server-side.

Initial roles:
- Owner
- Admin
- Member

Workspace-specific configuration should support:
- Custom prospect pipeline stages.
- Custom project statuses.
- Workspace settings.
- Member management.

Never allow users to access another workspace's
data without explicit authorization.

## 4. Technology Stack

Frontend:
- React
- Vite
- TypeScript

Backend:
- Node.js
- Express
- TypeScript

Database:
- MongoDB
- Mongoose

Supporting technologies:
- Zod validation.
- Argon2id password hashing.
- HttpOnly authentication cookies.
- Access and refresh session management.
- CSRF protection.
- REST API under /api/v1.

Maintain TypeScript strictness.

Always follow existing implementation and
repository conventions.

Do not introduce new dependencies without
a clear engineering justification.

## 5. Authentication & Security

Authentication foundation includes:
- User registration.
- User login.
- Current user endpoint.
- Session refresh.
- Logout.
- Password hashing using Argon2id.
- HttpOnly cookies.
- CSRF protection.
- Session expiration and invalidation.

Security priorities:
1. Authentication correctness.
2. Authorization correctness.
3. Workspace isolation.
4. Input validation.
5. Data integrity.
6. Secure session management.

Never trust frontend authorization.
Never expose password hashes, secrets, or tokens.
Never weaken security controls to make tests pass.

## 6. Product Design Direction

Design philosophy:
Modern SaaS / Technology.

Initial theme:
Light theme.

Dark mode and theme switching are deferred
to a future update.

UI principles:
- Clean and professional.
- Interactive and responsive.
- High-quality visual hierarchy.
- Functional dashboard components.
- Real API/database integration.
- No fake dashboard metrics.
- No decorative interactions without functionality.

Dashboard cards, charts, and pipeline summaries
should reflect actual application data.

## 7. Important Business Logic

### Prospect Pipeline

Initial example stages:
- New Lead
- Contacted
- Interested
- Meeting
- Proposal
- Won
- Lost

Pipeline stages should be configurable
at workspace level.

### Project Financial Logic

Projects support:
- Project value.
- Payments.
- Installments.
- Outstanding balance.

Pro Bono projects:
- Project value = Rp0.
- Payment status = N/A.
- Outstanding balance = Rp0.
- No contract payment requirement.

Do not alter these business rules without approval.

## 8. Development Philosophy

BizzLab is being developed as a serious
production-oriented SaaS product.

Priorities:
- Security before convenience.
- Data integrity before visual polish.
- Maintainability before unnecessary abstraction.
- Real functionality before mock demonstrations.
- Incremental implementation.
- Verifiable testing.

Do not prematurely implement future modules.

Do not replace existing working implementations
without understanding their purpose.

## 9. Development Workflow

For every task:

1. Understand the requested scope.
2. Read relevant project documentation.
3. Inspect relevant implementation.
4. Implement focused changes.
5. Run relevant automated tests.
6. Run TypeScript typecheck.
7. Run production build when applicable.
8. Perform browser testing for UI changes.
9. Report results and remaining issues.

Do not repeatedly audit completed work.

Do not silently expand task scope.

Never claim something is tested without evidence.

## 10. GitHub & Project Management

GitHub repository:
https://github.com/bizzlabagency/bizzlab-crm

Repository visibility:
Private.

GitHub is the source of truth for code.

Documentation is the source of truth for
product decisions and technical handover.

Rules:
- Never discard existing user changes.
- Never reset or force push without approval.
- Never commit or push without approval.
- Keep commits focused and understandable.

## 11. Current Development Position

Current development phase:
Phase 4.6 — Application Layout & Integration.

Implementation has been tested through local
running and automated tests.

Previously reported verification:
- 5/5 integration tests passed.
- 10/10 unit tests passed.
- Build passed.
- Concurrent me() requests resulted in
  one refresh request.
- Logged-out sessions returned HTTP 401.

IMPORTANT:
These are previously reported results.
They are not proof of the current working tree.

Current outstanding task:
Actual browser verification of Phase 4.6.

Browser verification must cover:
- Login and logout.
- Session persistence.
- Application navigation.
- Sidebar and menu interactions.
- Desktop responsiveness.
- Mobile responsiveness.
- Browser console errors.
- Network errors.
- Actual API integration.

Do not mark Phase 4.6 complete until
browser verification is successful.

## 12. Immediate Next Development Phase

After Phase 4.6 verification:

Phase 5 — Workspace & RBAC.

Expected development direction:
- Workspace data model.
- Workspace membership.
- Owner/Admin/Member roles.
- Authorization middleware.
- Tenant isolation.
- Active workspace management.
- Member invitations.

Follow the existing roadmap and implementation
documentation for exact scope and acceptance criteria.

Do not start Phase 5 before Phase 4.6
verification is complete.

## 13. Communication Preferences

Communicate with the project owner in Bahasa Indonesia.

Be:
- Concise.
- Technical.
- Transparent.
- Practical.

Explain important architectural decisions.

When presenting implementation results,
include:
- What changed.
- Why it changed.
- Files modified.
- Tests executed.
- Test results.
- Remaining issues.

The project owner makes final decisions
on scope, architecture, and Git operations.
