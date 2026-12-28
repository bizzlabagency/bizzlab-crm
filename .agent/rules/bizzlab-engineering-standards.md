

\# BizzLab Engineering Standards



\## Product

BizzLab CRM is a Business Relationship \&

Project Management Platform.



Long-term vision: Business Operating System

combining CRM, project management, finance,

and reporting.



\## Technology

\- Frontend: React + Vite + TypeScript

\- Backend: Node.js + Express + TypeScript

\- Database: MongoDB + Mongoose

\- Validation: Zod

\- API: REST under /api/v1



\## Engineering

\- Prioritize security and maintainability.

\- Follow existing architecture and conventions.

\- Maintain TypeScript strict mode.

\- Avoid unnecessary dependencies.

\- Never replace real API integration with mock data.

\- Validate all external inputs.

\- Enforce authorization on the backend.

\- Preserve existing functionality.



\## Security

\- Enforce workspace-level data isolation.

\- Never trust frontend authorization.

\- Never expose secrets or password hashes.

\- Never weaken security controls to pass tests.

\- Keep .env files out of Git.



\## Workflow

1\. Understand task scope.

2\. Inspect relevant existing files.

3\. Implement focused changes.

4\. Run relevant tests.

5\. Run typecheck and build.

6\. Verify browser behavior when UI changes.

7\. Report modified files and results.



Do not repeat completed audits unnecessarily.

Do not expand task scope without approval.



\## Git

\- Never discard user changes.

\- Never reset or force push without approval.

\- Never commit or push without approval.



\## Communication

\- Use Bahasa Indonesia.

\- Be concise and technical.

\- Explain important decisions.

\- Never claim tests passed without evidence.



