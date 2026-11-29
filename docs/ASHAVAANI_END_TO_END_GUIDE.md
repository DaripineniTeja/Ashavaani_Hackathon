# AshaVaani

## End-to-End Hackathon Project Guide

**A multilingual, voice-first visit-documentation prototype for ASHA workers**  
**Wispr Hackathon | Synthetic data only | Prepared 29 November 2026**

---

## 1. Executive summary

AshaVaani helps an ASHA worker turn a household or beneficiary conversation into a structured, reviewable visit record. The worker can speak or type, answer guided questions one at a time, review what local AI extracted, hear the proposed record read back, correct it, and explicitly confirm it before anything is saved.

AshaVaani is documentation-first. It does not diagnose, prescribe, make clinical decisions, claim government compliance, or automatically reject a worker. Unknown information remains unknown, source words remain visible, and final saving requires explicit confirmation.

### Top priorities for the hackathon demo

1. Voice-first workflow with local Whisper transcription.
2. One-question-at-a-time personal and medical-history capture.
3. Local Ollama structured extraction followed by human review.
4. Automatic read-back and explicit confirmation before saving.
5. Privacy-aware local processing with no raw-audio retention.
6. Worker lifecycle security: registration, verification, approval, MFA, notifications, suspension.
7. Admin accountability: worker details, resume review, visits, cancellation, and audit events.

## 2. What the project contains

### User-facing product

- Public landing, About, How it works, Languages, Privacy, Terms, Accessibility, Support, and Data Deletion pages.
- Worker registration with name, email, password, preferred language, and PDF-only resume upload.
- Password visibility eye control with animation.
- Local demo email-verification link and resend-verification flow.
- Worker login, secure session cookie, logout, logout-all, pending/rejected/suspended messages, and MFA setup.
- Worker dashboard with visits, follow-ups, households, notifications, provider status, language preference, offline drafts, CSV export, and deletion-request control.
- Admin login with TOTP authenticator code.
- Admin dashboard with aggregate metrics, pending registrations, worker accounts, verification status, resume access, advisory review, provider status, and confirmed visits.

### Voice and documentation

- Microphone picker for available devices.
- Browser permission handling, noise suppression, echo cancellation, automatic gain control, high-pass filtering, gain boost, limiter, input meter, and quiet-input warning.
- Local Whisper transcription through the STT service.
- English, Hindi, and Telugu language routing.
- Fine-tuned Hindi/Telugu model support in the STT build path.
- Typed fallback whenever voice is unavailable.
- Guided questionnaire with one question visible at a time.
- Questions cover beneficiary identity, age, household code, volunteered concern/history, pregnancy/infant/vaccination/nutrition details, and referral/follow-up.
- Local Ollama structured extraction with deterministic fallback.
- Structured categories, quantities, dates, household codes, beneficiary names, destinations, notes, and source text.
- Missing-detail clarification for household and referral destination.
- Review screen with edit and remove-point controls.
- Automatic speech read-back plus manual read-back button.
- Explicit confirmation checkbox before saving.
- Transactional, idempotent server save.
- Encrypted local progress drafts and encrypted offline visit drafts.
- CSV export for confirmed worker visits.

### Admin and governance

- Pending registration approval or rejection.
- In-app notifications after approval or rejection.
- Rejected-profile message with future re-application date.
- Worker details opened by name or email.
- Passwords never displayed to administrators.
- Email verification status shown to administrators.
- Resume filename, size, secure open link, and advisory AI review.
- Local Ollama resume review with score, rating, summary, strengths, and concerns.
- Advisory review never auto-rejects a worker.
- Suspend and restore worker access.
- Active sessions revoked on suspension.
- Worker notifications and audit events.
- Admin confirmed-visit list, structured details, and reversible cancellation status.
- Audit records exclude transcripts and health narratives.

## 3. Architecture

    Worker browser
       |
       v
    React 19 + Vite frontend
       | microphone, questions, review, read-back, confirmation
       v
    Express 5 API trust boundary
       | authentication, Zod validation, roles, rate limits
       | local AI extraction, transaction, audit
       v
    PostgreSQL 17 via Prisma 6.12

    Docker Compose:
      app :4000 | db PostgreSQL 17 | stt :8001

    Local demonstration host:
      Ollama qwen2.5:3b on :11434

| Layer | Implementation | Purpose |
|---|---|---|
| Frontend | React 19, Vite 7, React Router 7, CSS | Worker and admin UI |
| API | Express 5, TypeScript, tsx | Trust boundary |
| Database | PostgreSQL 17, Prisma 6.12 | Users, visits, activities, audits |
| Validation | Zod 4 | Server-side request validation |
| Passwords | Argon2id | Password hashing |
| Sessions | Opaque HttpOnly cookie, hashed token | Session security |
| Speech | faster-whisper, CPU int8 | Local transcription |
| AI | Ollama qwen2.5:3b | Extraction and advisory resume review |
| Offline | IndexedDB, PBKDF2, AES-GCM | Encrypted device-local drafts |
| Tests | Vitest, Playwright, axe-core, k6 fixture | Quality validation |

## 4. Complete worker journey

### Register

1. Open /register.
2. Enter name, email, password, language, and PDF resume.
3. UI and server enforce PDF type and 200 KB maximum.
4. Duplicate emails are rejected.
5. Account is created as PENDING.
6. A local demo verification link is shown. Production email delivery is not configured.

### Verify and wait

1. Open the verification link.
2. Email becomes verified.
3. Worker still waits for administrator approval.
4. Pending login explains that the request is under review.
5. Rejected login explains the rejection and future re-application date.

### Admin review

1. Admin signs in with password and TOTP.
2. Admin opens the worker by name or email.
3. Admin sees name, email, verification status, status, language, and resume.
4. Admin can run local advisory resume review.
5. Admin approves or rejects.
6. Worker receives an in-app notification.

### Worker security

1. Approved worker signs in.
2. Worker opens Account security.
3. Worker adds the secret or URI to an authenticator.
4. Worker enters the six-digit code.
5. Future logins require MFA.

### Document a visit

1. Choose English, Hindi, or Telugu.
2. Select a microphone or use the system default.
3. Ask one question at a time.
4. Answer by speech or typing.
5. Save encrypted progress if interrupted.
6. Review captured answers.
7. Local Ollama extracts structured fields.
8. Edit every proposed point.
9. Listen to automatic read-back.
10. Check explicit confirmation.
11. Server validates and saves transactionally.
12. Confirmation and audit events are created.

### Offline recovery

1. Save an encrypted draft with a local passphrase.
2. Draft stays in IndexedDB on that device.
3. Reopen and enter the passphrase.
4. Progress-only drafts are reused in a later visit.
5. Completed drafts require review and explicit confirmation before sync.

## 5. API surface

### Authentication and profile

- GET /api/health
- POST /api/auth/register
- GET /api/auth/verify-email
- POST /api/auth/resend-verification
- POST /api/auth/login
- POST /api/auth/logout
- POST /api/auth/logout-all
- GET /api/auth/me
- POST /api/auth/mfa/setup
- POST /api/auth/mfa/confirm
- PATCH /api/profile/language

### Worker

- POST /api/voice/extract
- GET /api/voice/status
- POST /api/voice/transcribe
- POST /api/visits/confirm
- GET /api/dashboard
- GET /api/exports/visits.csv
- POST /api/account/deletion-request
- GET /api/notifications

### Admin

- GET /api/admin/summary
- GET /api/admin/registrations
- PATCH /api/admin/registrations/:id
- GET /api/admin/workers
- PATCH /api/admin/workers/:id/status
- GET /api/admin/workers/:id/resume
- POST /api/admin/workers/:id/resume/score
- GET /api/admin/visits
- PATCH /api/admin/visits/:id/cancel

## 6. Security and safety

- Argon2id password hashing.
- Opaque session tokens stored as SHA-256 hashes.
- HttpOnly, SameSite cookie.
- Helmet security headers.
- Restricted CORS.
- Origin checks for mutating requests.
- Rate limits on authentication, extraction, and transcription.
- Zod validation at the server trust boundary.
- Role checks on protected routes.
- Worker queries scoped by authenticated worker ID.
- Safe fields only from /api/auth/me.
- Resume restricted to PDF and 200 KB.
- CSV formula-injection neutralization.
- Audit metadata excludes transcripts and health narratives.
- Confirmation audit hash uses SHA-256 of transcript plus structured activities.
- Raw audio is not stored.
- AI review does not diagnose, prescribe, infer protected traits, or auto-reject.

## 7. Local runbook

    cd "C:\Users\DARIPINENI TEJA\Projects\Wispr_Hackathon"
    docker compose up --build -d
    docker compose exec -T app npm run db:migrate
    docker compose exec -T app npm run db:seed

Local URLs:

- App: http://localhost:4000
- Admin: http://localhost:4000/admin
- Worker: http://localhost:4000/login
- App health: http://localhost:4000/api/health
- STT health: http://localhost:8001/health

Verified health responses:

    {"status":"ok","providerMode":"local-ai","message":"Local AI mode: speech and visit notes are processed on this computer."}
    {"status":"ok","model":"small","indic":["hi","te"]}

Demo credentials are synthetic. Run npm run db:seed locally to print current credentials and TOTP secret. Never place passwords or TOTP secrets in GitHub, screenshots, or a public document.

## 8. GitHub and Vercel

### GitHub

https://github.com/DaripineniTeja/Ashavaani_Hackathon

The repository contains application code, Docker files, Prisma migrations, tests, documentation, and synthetic resume fixtures. Secrets, node_modules, dist, reports, and local artifacts are ignored.

### Vercel frontend

https://ashavaani-wisprhackathon.vercel.app

The current Vercel deployment is a frontend preview. Deployment Protection may require the signed-in Vercel account. The current frontend does not host /api, PostgreSQL, Whisper, or Ollama.

For full public E2E, host the API and dependencies separately, configure a public HTTPS API origin, and set DATABASE_URL, SESSION_SECRET, STT_URL, and the AI service endpoint.

## 9. Verification evidence

- npm run check passed.
- npm run build passed.
- Vitest passed 9/9 unit tests.
- Public Playwright and accessibility tests passed in earlier runs.
- Docker app rebuilt and restarted.
- Database migrations applied with no pending migrations.
- App health reported local-AI mode.
- STT health reported Hindi and Telugu.
- Docker-to-Ollama request returned HTTP 200.
- Unauthenticated admin access returned HTTP 401.
- Synthetic resumes were created and parsed by the app extractor.
- GitHub push completed on main with secrets excluded.
- Vercel frontend build completed and AshaVaani HTML returned through authenticated CLI verification.

Fixtures:

- tests/fixtures/resumes/asha-matching-resume.pdf
- tests/fixtures/resumes/unrelated-resume.pdf

## 10. Remaining work and honest release status

### Highest priority before a winning live demo

1. Host Express API and PostgreSQL outside Vercel or adapt the API to supported serverless deployment.
2. Host Whisper STT over HTTPS.
3. Host Ollama or an approved remote AI service; do not expose a home PC directly.
4. Configure real email delivery or clearly present the local verification-link demo.
5. Complete human Chrome microphone tests in English, Hindi, and Telugu.
6. Test both synthetic resumes through registration and Admin Review.
7. Run authenticated browser click-through for MFA, suspension, cancellation, offline drafts, CSV, and deletion request.
8. Improve Telugu-script extraction and reduce local CPU latency.

### Known limitations

- UI copy is primarily English; language selection routes speech but is not full interface localization.
- Local Ollama extraction can take 70–110 seconds on CPU.
- Telugu-script extraction is weaker than English and romanised Telugu-English.
- Real human microphone and audible read-back testing require Chrome and a user.
- Supervisor UI is not implemented.
- Password-reset delivery, Google OAuth, workflow-specific forms, and PDF visit reports are not implemented.
- Full authenticated Playwright regression coverage is not complete.
- Load, stress, soak, and recovery testing are not certified.
- Vercel deployment is frontend-only.

Current honest decision: **NO-GO for production, GO for a synthetic local hackathon demonstration when the Docker runbook and limitations are disclosed.**

## 11. Judge-ready demonstration

1. Show local-AI health status.
2. Register a synthetic worker with a matching resume.
3. Verify email and approve through Admin MFA.
4. Show resume review, email status, and no password exposure.
5. Enable worker Authenticator MFA.
6. Start a visit and demonstrate one-question capture.
7. Use English first, then show Hindi/Telugu routing if time allows.
8. Show extraction, source text, corrections, read-back, and confirmation.
9. Show dashboard persistence and Admin visit details.
10. Close with: “AshaVaani documents what was said; it does not diagnose or prescribe.”

## 12. Positioning

**AshaVaani is a privacy-aware documentation assistant for frontline health workers.** Its differentiator is the complete human-in-the-loop chain: ask respectfully, capture locally, extract conservatively, read back, correct, explicitly confirm, and audit.

---

**AshaVaani | Synthetic-data prototype | Not medical advice | Not a government record system**
