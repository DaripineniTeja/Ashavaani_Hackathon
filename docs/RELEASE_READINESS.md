# Release readiness

Assessment date: 27 November 2026. This is a synthetic-data prototype, not a production clinical system.

## Implemented and tested

- Strict TypeScript React/Vite production build.
- Responsive public pages, worker registration/login forms and demo-mode notice.
- Deterministic multi-activity extraction with quantity preservation, unknown values and one-question clarification.
- Editable review, correction, explicit-confirmation gate and server-side Zod validation.
- Argon2id credential handling, opaque hashed sessions, role middleware, rate limiting and origin checks.
- Normalised Prisma schema, initial PostgreSQL migration and synthetic seed.
- Worker-scoped dashboard queries, transactional/idempotent confirmed saves and aggregate admin queries.
- AES-GCM encrypted IndexedDB drafts and API-excluding service-worker cache.
- Desktop/mobile public navigation, no-horizontal-overflow and axe-core checks.

Observed commands:

- `npm run db:generate` — passed (Prisma Client 6.12.0).
- `npm run check` — passed.
- `npm test` — 6/6 unit tests passed.
- `npm run build` — passed; production assets emitted to `dist/client`.
- `npm run test:e2e` — 6/6 Playwright tests passed after one accessible-name defect was fixed.
- `npm audit --audit-level=high` — passed, 0 vulnerabilities after dependency upgrades/pinning.

## Implemented but partially tested

- Worker registration approval, authenticated dashboards, login/logout, admin TOTP verification, CSV export, account deletion requests and database transactions compile but were not run against PostgreSQL on this host.
- Dockerfile, Compose and GitHub Actions are provided but Docker startup was not executed locally.
- Encrypted offline draft save/recovery is implemented in-browser; authenticated sync needs the database-backed E2E environment.

## Simulated or mocked

- Speech-to-text, language understanding and structured extraction use browser capability or deterministic fixtures.
- English, Hindi-English and Telugu-English examples are demo fixtures; other scheduled languages are configurable but not verified.
- Provider health reports demo mode; no external speech or AI provider is called.

## Planned but not implemented

- Full password-reset delivery, Google OAuth, administrator MFA setup/recovery-code UX, session-management UI and supervisor UI.
- Workflow-specific maternal/newborn/immunisation/nutrition forms, PDF exports, advanced report builder and government-system adapters.
- Record conflict-resolution UI, background sync and full authenticated Playwright/security suites from the master checklist.
- Production TOTP envelope encryption; the demo seed stores its secret directly and is explicitly local-only.

## Blocked by credentials or infrastructure

- Docker Compose startup, migration deployment, seed execution and database-backed browser testing: Docker/PostgreSQL are unavailable on this machine.
- External provider tests: no provider credentials were supplied or required for demo mode.
- k6 execution: k6 is not installed.

## Professional review required

Legal/privacy basis, consent wording, retention, operator identity, storage region, Indian health-data obligations, clinical safety, threat modelling, penetration testing, accessibility testing with assistive-technology users and production infrastructure all require qualified review. No compliance certification is claimed.
