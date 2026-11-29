# AshaVaani implementation plan

## Goal

Deliver a safe, synthetic-data-only Round 2 prototype demonstrating the complete vertical slice:

worker login → language selection → voice/demo input → multi-activity extraction → clarification → correction → explicit confirmation → transactional save → retrieval → protected offline draft.

## Environment inventory (2026-11-27)

- Workspace: empty directory at project start; no Git repository detected.
- OS: Windows; detailed CIM inventory is restricted by the host.
- Node.js: 22.17.1; npm: 11.1.0.
- Docker / Docker Compose: not installed or not on `PATH`.
- Browser CLI: Edge, Chrome and Firefox not discoverable on `PATH`.
- Free space on C: approximately 126 GiB. Total RAM could not be read under current permissions.

## Phases

1. Scaffold strict TypeScript React/Vite frontend and Express API.
2. Define Prisma/PostgreSQL schema, migration and synthetic seed.
3. Implement secure sessions, worker approval, role/record authorization and admin MFA foundations.
4. Implement deterministic replaceable voice adapters and validated state machine.
5. Build responsive public pages and worker/admin dashboards.
6. Add encrypted IndexedDB drafts, idempotent synchronization and service worker shell caching.
7. Add tests, Docker Compose, CI, security/privacy docs and honest release report.

## Safety boundaries

- No diagnosis, prescribing, clinical decision support or real beneficiary data.
- Extraction is an untrusted proposal; Zod and deterministic rules validate it.
- No save before explicit confirmation and server authorization.
- Demo provider fixtures replace external AI/speech services when keys are absent.
- Docker and browser E2E verification are blocked locally until those tools are installed.
