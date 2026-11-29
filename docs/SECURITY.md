# Security

This prototype uses Argon2id password hashes, opaque hashed session tokens in HttpOnly SameSite cookies, session revocation, rate limiting, Helmet headers, restricted CORS, mutating-request origin checks, request limits, Zod validation and record-scoped queries. CSV exports neutralise spreadsheet formulas. Audit metadata excludes raw speech and health narratives.

Production deployment requires independent threat modelling, penetration testing, secret rotation, TLS termination, managed PostgreSQL backups, dependency review and an OWASP ASVS/API Top 10 assessment. No certification or legal compliance is claimed.
