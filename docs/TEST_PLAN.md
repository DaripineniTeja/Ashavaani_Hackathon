# Test plan

- Unit: schemas, date/quantity parsing, intent routing, state transitions, permissions, idempotency and CSV safety.
- Integration: registration/approval, sessions, MFA, authorization, confirmation transaction and sync retry (requires PostgreSQL).
- Browser: public pages, worker/admin flows, voice demo, corrections, offline recovery, mobile and keyboard use.
- Accessibility: axe-core, names, labels, focus, contrast and overflow.
- Security: injection payloads, access-control boundaries, CSRF/origin checks, rate limits, session invalidation, headers and secret/dependency scans.
- Performance: k6 scripts against synthetic seeded data only.

Commands and observed results are recorded in `docs/RELEASE_READINESS.md`.
