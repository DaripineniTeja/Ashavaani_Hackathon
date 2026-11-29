# PROJECT_STATUS — AshaVaani

Last audited: 2026-11-27 (Codex continuation). Evidence = commands actually run, or code read.

## Latest continuation evidence (2026-11-27)
- Compared current `docker-compose.yml`, `server/extract.ts`, `server/index.ts`, and `server/voice.ts` with the paused handover: the Ollama local-AI path and multilingual keyword fallback are present as documented. This file's older pre-Ollama notes were stale and are being superseded by the current state below.
- `docker compose up --build -d app` — **blocked**: Docker Desktop Linux engine unavailable (`failed to connect to the Docker API at npipe:////./pipe/dockerDesktopLinuxEngine; check if the path is correct and if the daemon is running`). No container health or `/api/health` result could be obtained.
- `npm run check` — pass.
- `npm test` — pass: 2 files, 9/9 tests.

## Latest runtime verification (2026-11-27)
- User ran `docker compose up --build -d app` from the project directory — pass.
- User ran `Invoke-WebRequest -UseBasicParsing http://localhost:4000/api/health | Select-Object -ExpandProperty Content` — pass.
- Exact response: `{"status":"ok","providerMode":"local-ai","message":"Local AI mode: speech and visit notes are processed on this computer."}`.
- App container is now rebuilt with the Ollama extraction path.

## STT model verification (2026-11-27)
- `docker compose up --build -d stt` — pass; image built and the STT container was recreated and started.
- `Invoke-WebRequest -UseBasicParsing http://localhost:8001/health | Select-Object -ExpandProperty Content` — pass.
- Exact response: `{"status":"ok","model":"small","indic":["hi","te"]}`.
- Hindi and Telugu fine-tuned models are now available through the STT service.

## Ollama-only optimization (2026-11-27)
- Kept `qwen2.5:3b` as the only extraction model, per user direction; no `gemma3` model was installed and no model/config switch was made.
- Added a visible long-running extraction state in `src/App.tsx`: `Processing · local AI may take up to two minutes`.
- `npm run check` — pass.
- `npm run build` — pass; Vite output `dist/client/assets/index-Cahr1vTW.js` 300.40 kB / 95.92 kB gzip.
- `npx vitest run --pool=threads --maxWorkers=1` — pass: 2 files, 9/9 tests.
- The existing Ollama benchmark was attempted but emitted no usable result rows in this environment; extraction prompt/model settings were left unchanged.
- Regular Chrome human voice test attempted through computer-use controls but Chrome was unavailable/not connected; microphone behavior remains unverified. The in-app browser is not valid evidence because it blocks microphone access.

## Microphone recovery fix (2026-11-27)
- Fixed stale persisted microphone IDs in `src/MicCapture.tsx`. When a previously selected device disappears, the UI now clears the saved ID, falls back to System default, and explains the recovery.
- Triggering evidence: screenshot error `The selected microphone is no longer available. Choose another one.`.
- `npm run check` — pass.
- `npm run build` — pass.
- `npx vitest run --pool=threads --maxWorkers=1` — pass: 2 files, 9/9 tests.
- `docker compose up --build -d app` — pass; rebuilt app container started.
- `/api/health` — pass: `{"status":"ok","providerMode":"local-ai","message":"Local AI mode: speech and visit notes are processed on this computer."}`.

## Built-in microphone capture fix (2026-11-27)
- User requirement: voice capture must work without earphones. Screenshot showed `LISTENING`, an empty level meter, and the quiet-input warning.
- Updated `src/recorder.ts` to explicitly resume the Web Audio `AudioContext` before the microphone processing graph starts.
- `npm run check` — pass.
- `npm run build` — pass.
- `npx vitest run --pool=threads --maxWorkers=1` — pass: 2 files, 9/9 tests.
- `docker compose up --build -d app` — pass; rebuilt app started.
- `/api/health` — pass: `{"status":"ok","providerMode":"local-ai","message":"Local AI mode: speech and visit notes are processed on this computer."}`.
- Human built-in-mic verification remains pending in regular Chrome.

## Language scope update (2026-11-27)
- Removed extra language options from the UI. The registration selector, dashboard selector, voice labels, and public Languages page now expose only English, Hindi, and Telugu.
- `npm run check` — pass.
- `npm run build` — pass.
- `npx vitest run --pool=threads --maxWorkers=1` — pass: 2 files, 9/9 tests.
- `docker compose up --build -d app` — pass.
- `/api/health` — pass: local-AI mode.

## Accessibility and registration tranche (2026-11-29)
- Menu links now close the mobile menu automatically after navigation/sign-out.
- Login and registration password fields have animated show/hide eye controls.
- Registration success is explicit, disables the submitted form, and duplicate email requests now return HTTP 409 rather than appearing successful.
- Admin provider status now reads live `/api/health` and reports local Ollama + Whisper as configured; the stale deterministic-demo label is removed.
- `npm run check` — pass.
- `npx vitest run --pool=threads --maxWorkers=1` — pass: 2 files, 9/9 tests.
- `npm run build` — pass.
- `docker compose up --build -d app` — pass; health verified with `providerMode:"local-ai"` after a short startup retry.
- Pending larger features: PDF resume upload/validation, local AI resume scoring, admin worker/visit management, structured questionnaire, automatic read-back, and save-during-recording workflow.

## Zero-cost account security flow (2026-11-29)
- Added account-security migration `20261129000100_account_security` with email verification fields, rejection cooldown date, and in-app `Notification` records.
- Registration creates a single-use 24-hour email-verification link. Because no email provider is configured, the link is shown as a local demo email link.
- Worker login requires verified email; rejected profiles receive a reapply-after date.
- Admin approval/rejection creates an in-app notification visible on the worker dashboard.
- Workers can enroll Authenticator/TOTP MFA from the dashboard; once enabled, every worker login requires the 6-digit code.
- Demo worker is seeded as email-verified for continuity.
- `npm run db:generate` — pass.
- `npm run check` — pass.
- `npm run build` — pass.
- `npx vitest run --pool=threads --maxWorkers=1` — pass: 2 files, 9/9 tests.
- Docker migration applied and seed rerun successfully; `/api/health` reports local-AI mode.
- Item 5 is unspecified. Real email delivery remains intentionally out of scope until an SMTP/API provider is chosen.

## Verification-link recovery (2026-11-29)
- Added `/resend-verification` and `POST /api/auth/resend-verification` for pending workers who closed the registration page before opening the local demo link.
- App rebuilt and health verified in local-AI mode.
- `npm run check` — pass; `npm run build` — pass; tests remain 9/9.

## Pending registration status (2026-11-29)
- Valid pending worker accounts now see an explicit administrator-review message at login instead of `Invalid credentials or account unavailable`.
- Build, 9/9 tests, Docker rebuild, and local-AI health verification pass.

## Guided visit workflow and automatic read-back (2026-11-29)
- Voice capture now exposes suggested questions for every visit: household/beneficiary, activity or observation, quantity, date, and referral destination.
- When extraction completes and the review screen opens, the structured activities are automatically read aloud when browser speech output is available. The worker can replay it with `Read back aloud`, edit the extracted fields, and must still explicitly confirm before saving.
- `npm run check` — pass.
- `npm run build` — pass; Vite output `dist/client/assets/index-Ba9kr1-1.js 306.96 kB` / `97.43 kB` gzip and CSS `17.13 kB` / `4.92 kB` gzip.
- `npx vitest run --pool=threads --maxWorkers=1` — pass: 2 files, 9/9 tests.
- `docker compose up --build -d app` — pass; app recreated and started.
- `curl.exe --max-time 10 http://localhost:4000/api/health` — pass: `{"status":"ok","providerMode":"local-ai","message":"Local AI mode: speech and visit notes are processed on this computer."}`.
- Human regular-Chrome voice/read-back testing remains pending. Resume PDF upload/scoring and detailed admin management remain backlog items.

## Transcription retry error cleanup (2026-11-29)
- Fixed stale error UI after a retry: a successful Whisper transcription now clears any previous speech-service/transcription error before displaying the success notice.
- `npm run check` — pass.
- `npm run build` — pass; Vite output `dist/client/assets/index-Dw-h0Gdh.js 306.96 kB` / `97.43 kB` gzip.
- `npx vitest run --pool=threads --maxWorkers=1` — pass: 2 files, 9/9 tests.
- `docker compose up --build -d app` — pass; app recreated and started.
- `curl.exe --max-time 10 http://localhost:4000/api/health` — pass: `{"status":"ok","providerMode":"local-ai","message":"Speech and visit notes are processed on this computer."}` (full response retains the local-AI message).
- Human failed-then-successful recording verification remains the next exact test.

## Beneficiary questions and STT availability fix (2026-11-29)
- Replaced the earlier operational questions with beneficiary-focused prompts covering identity/age/household details, concerns or symptoms in the person’s own words, known conditions/allergies/medicines, relevant pregnancy/infant/vaccination details, and other health history.
- Added explicit non-diagnostic/privacy guidance: ask respectfully, record only volunteered information, and do not diagnose or prescribe.
- Root cause of the earphone error was service availability, not the earphone: `wispr_hackathon-stt-1` was `Exited (255)` while the selected external microphone remained visible.
- Restarted STT and verified `curl.exe --max-time 15 http://localhost:8001/health` → `{"status":"ok","model":"small","indic":["hi","te"]}`.
- Added `app` → healthy `stt` dependency in `docker-compose.yml` so normal Compose startup waits for Whisper readiness.
- App was started with `docker compose up -d app` after the app image build completed; final `docker compose ps` showed app/db/STT running, with STT healthy.
- Final app health: `curl.exe --max-time 10 http://localhost:4000/api/health` → `{"status":"ok","providerMode":"local-ai","message":"Local AI mode: speech and visit notes are processed on this computer."}`.
- `npm run check` — pass; `npm run build` — pass; `npx vitest run --pool=threads --maxWorkers=1` — pass, 2 files / 9 tests.
- Human connected-earphone testing remains pending after a hard refresh.

## PDF resume upload foundation (2026-11-29)
- Worker registration now requires a PDF resume no larger than 200 KB.
- Client validation checks `.pdf`, `application/pdf`, and size; server validation additionally checks decoded byte length and the `%PDF-` file signature.
- Resume metadata and synthetic PDF content are stored on the worker record for this local prototype; admin pending-registration results show the filename and size.
- Added and applied Prisma migration `20261129000200_worker_resume`.
- `npm run db:generate` — pass.
- `npm run check` — pass.
- `npm run build` — pass; Vite output `dist/client/assets/index-Bq796tg_.js 308.18 kB` / `97.89 kB` gzip.
- `npx vitest run --pool=threads --maxWorkers=1` — pass: 2 files, 9/9 tests.
- `docker compose build app` and `docker compose up -d app` — pass; migration deploy applied successfully.
- App health: `{"status":"ok","providerMode":"local-ai","message":"Local AI mode: speech and visit notes are processed on this computer."}`.
- STT health: `{"status":"ok","model":"small","indic":["hi","te"]}`.
- Local AI resume scoring is not implemented yet; it must remain advisory and never auto-reject a worker.

## Admin worker details and privacy-safe resume view (2026-11-29)
- Added an admin worker directory with name, email, status, email verification status, and resume availability.
- Clicking a worker name or email opens details. Clicking `Resume` opens the PDF through an admin-protected endpoint.
- Passwords are never returned by the worker list/detail endpoints and are never displayed in the UI.
- Added safe `GET /api/admin/workers` and protected `GET /api/admin/workers/:id/resume` routes.
- Pending registration review includes `Verified` / `Not verified` status while retaining Approve/Reject actions.
- `npm run check` — pass.
- `npm run build` — pass; Vite output `dist/client/assets/index-BNhez9Yu.js 310.47 kB` / `98.31 kB` gzip.
- `npx vitest run --pool=threads --maxWorkers=1` — pass: 2 files, 9/9 tests.
- `docker compose build app` + `docker compose up -d app` — pass; app, db, and healthy STT running.
- App health remains local-AI mode.
- Next: verify the click-through in the admin browser, then implement removal controls and advisory local resume scoring.

## Advisory local AI resume scoring (2026-11-29)
- Admins can run a local Ollama review on stored PDF resume text. The review considers only ASHA role relevance: education, community/health outreach experience, communication, and language skills.
- Saved result: 0–100 score, `GOOD` / `BETTER` / `NEEDS_REVIEW` / `POOR` rating, summary, strengths, concerns, and timestamp.
- The review is explicitly advisory; it never diagnoses, prescribes, infers protected traits, auto-rejects, or makes the hiring decision.
- Added protected `POST /api/admin/workers/:id/resume/score` and migration `20261129000300_resume_review`.
- `npm run db:generate` — pass.
- `npm run check` — pass.
- `npm run build` — pass; Vite output `dist/client/assets/index-WUUq3QHx.js 312.10 kB` / `98.75 kB` gzip.
- `npx vitest run --pool=threads --maxWorkers=1` — pass: 2 files, 9/9 tests.
- `docker compose build app` + `docker compose up -d app` — pass; migration applied successfully; app/db/STT running.
- App health confirms local-AI mode; STT health confirms `small` with `hi` and `te`.
- Next: human-test the admin scoring button with a text-based synthetic PDF, then implement worker suspension/removal controls.

## Admin controls, visit management, and progress save (2026-11-29)
- Worker controls: reversible Suspend/Restore access. Suspending revokes active sessions, blocks future login, sends an in-app notification, and records an audit event. No data deletion.
- Visit controls: Admin can list confirmed visits, open structured details, and cancel visits. Cancelled visits remain in the database and audit history.
- Voice workflow: added `Save progress` before extraction. Current transcript is encrypted locally as a progress-only draft and is not submitted automatically; opening it reveals the saved text for reuse.
- `npm run check` — pass.
- `npm run build` — pass; Vite output `dist/client/assets/index-C7jWvcbE.js 315.67 kB` / `99.50 kB` gzip.
- `npx vitest run --pool=threads --maxWorkers=1` — pass: 2 files, 9/9 tests.
- `docker compose build app` + `docker compose up -d app` — pass; no pending migrations; app/db/STT running.
- App health confirms local-AI mode; STT health confirms `small` with `hi` and `te`.
- Unauthenticated `GET /api/admin/workers` returned 401, confirming the admin route remains protected.
- Manual authenticated browser verification remains: AI resume review with a text-based synthetic PDF, suspend/restore a worker, inspect/cancel a synthetic visit, and save/open recording progress.

## Resume Review service recovery (2026-11-29)
- Root cause of the Review failure was Ollama availability: `host.docker.internal:11434` returned connection refused because the host Ollama server was stopped.
- Started Ollama with `OLLAMA_HOST=0.0.0.0:11434`; the existing `qwen2.5:3b` model is available.
- Verified Docker-to-Ollama request: qwen2.5:3b `/api/generate` returned HTTP 200 and response `OK`.
- Admin usage remains: `Review` opens worker details; `Run local AI review` starts scoring. The CPU model may take time to return.
- Manual browser click-through is still required to confirm the final UI result with a stored text-based synthetic PDF.

## Worker verification redirect and guided questionnaire (2026-11-29)
- `/login` now always presents an account-switch login form instead of redirecting based on an existing session cookie. Successful login explicitly navigates workers to `/dashboard` and admins to `/admin`.
- Voice workflow now asks one guided beneficiary question at a time, with spoken or typed answer input and a Next-question action. Final answers are reviewed before extraction.
- Questions cover identity/age/household code, concerns or symptoms in the person’s own words, relevant history/conditions/allergies/medicines, pregnancy/infant/vaccination/nutrition details, and referral/follow-up.
- `Save progress` encrypts the current guided answers locally; existing extraction review/read-back/explicit confirmation remain required.
- `npm run check` — pass.
- `npm run build` — pass; Vite output `dist/client/assets/index-CUi2pg5G.js 317.89 kB` / `100.14 kB` gzip.
- `npx vitest run --pool=threads --maxWorkers=1` — pass: 2 files, 9/9 tests.
- Docker app rebuilt and restarted; app local-AI and STT health checks pass.
- Manual browser verification remains: email verification link with an existing admin session, then one-question voice flow in all three languages.

## Verified this session
- `npm run check` — pass
- `npm test` — 6/6 pass (schemas, demo extraction)
- `vite build` — pass (JS 287 kB / 91 kB gzip)
- Docker 29.9.3 + Compose v5.7.1 **are now installed and the daemon is running** (docs/RELEASE_READINESS.md says otherwise — outdated).
- Not run: e2e (last recorded run passed, `test-results/.last-run.json`), `npm audit`.
- **Docker Compose stack run (2026-11-27 ~12:36 IST):** build OK (~16 min, 453 MB context — no `.dockerignore`), migration applied, seed OK, `/api/health` OK. API-level walkthrough (curl):
  - Worker login ✅, dashboard ✅ (seeded follow-up + household), extract ✅ (4 activities, qty 5/2/1/1), confirm 201 ✅, repeat same key → `duplicatePrevented: true` ✅, `explicitConfirmation:false` → 400 ✅, dashboard updates ✅, CSV export ✅.
  - Worker → admin route 403 ✅, foreign Origin 403 ✅, no cookie 401 ✅, logout then reuse cookie 401 ✅.
  - Register → pending login 401 ✅ → admin login w/o TOTP 401 ✅, with TOTP 200 ✅ → summary ✅ → approve ✅ → new worker login 200 ✅; admin → worker dashboard 403 ✅.
  - Browser (built-in pane, http://localhost:4000): login → dashboard renders ✅. Voice modal not driven in UI (user was using the pane).
  - Service worker registration **fails** in the browser pane ("unknown error when fetching the script"); `/sw.js` serves 200 with JS. Cause not yet identified (maybe the pane itself, or HSTS/`upgrade-insecure-requests` on http localhost).

## Feature status
| Feature | Status | Evidence |
|---|---|---|
| Public pages (home, about, privacy, terms, a11y, support, deletion) | Completed & verified | Playwright public + axe tests passed previously |
| Mobile layout / no horizontal overflow (public) | Completed & verified (public only) | e2e |
| Demo extraction (multi-activity, quantities, clarification) | Completed & verified (unit) | 3 voice tests |
| Zod input validation | Completed & verified (unit) | 3 schema tests |
| Worker registration → admin approval | Completed & verified (API) | Docker run 2026-11-27 |
| Login/logout, sessions, role checks, origin check | Completed & verified (API); lockout/rate-limit/logout-all not exercised | Docker run |
| Admin TOTP MFA at login | Verified (API); no setup/recovery UX | Docker run |
| Worker dashboard (visits, follow-ups, households) | Verified (API + browser render) | Docker run |
| Confirm & save visit (transactional, idempotent) | Verified (API) | Docker run |
| CSV export (formula-safe) | Verified (API); no UI button | Docker run |
| Account deletion request | Implemented with worker dashboard UI; authenticated browser click-through remains | `server/index.ts`, `src/App.tsx` |
| Admin summary + registrations | Verified (API); admin UI not driven | Docker run |
| `/api/auth/me` | Fixed & verified — returns only id/email/name/role/status/preferredLanguage | Docker rerun |
| Voice input — local Whisper + tuned mic capture | Implemented. Verified via API with synthetic eSpeak clips: clean ✅ exact; −28 dB quiet ✅ exact; ~0 dB white noise (no browser NS) ⚠️ partial; Hindi (robotic eSpeak) ⚠️ partial. **Human mic test in Chrome pending.** ~4–8 s per 9 s clip on CPU | `stt/`, `src/recorder.ts`, `src/MicCapture.tsx`, `/api/voice/transcribe` |
| AI extraction of every spoken point (Claude or local Ollama, multilingual) | Implemented; Docker app rebuilt; live local-AI health check passed. Telugu-script quality and CPU latency still need improvement | `server/extract.ts`, `server/index.ts`, `docker-compose.yml` |
| Hindi/Telugu fine-tuned speech models | Implemented (build-time conversion); see HANDOVER for test status | `stt/convert.py`, `stt/app.py` |
| Browser Web Speech fallback | Implemented (used only when `STT_URL` unset) | `src/speech.ts` |
| Read-back (speechSynthesis, English) | Implemented; button renders; audio not verified | `src/speech.ts` |
| Multilingual UI strings (i18n) | Not started — UI is English only; language picker only tags the request | App.tsx |
| Hindi/Telugu number words 1–10 + native digits | Completed & verified (unit) | 3 new tests (9/9 total) |
| Encrypted offline drafts — save/list | Implemented, not tested in browser | offline.ts |
| Offline draft sync | Fixed; server accepts new draft payload (API 201). In-browser save→sync click-through not yet done | App.tsx `saveOffline`/`OfflineDrafts` |
| Clarification loop | Partial — one message shown; no follow-up question flow | App.tsx |
| Supervisor role UI | Not started | role exists in schema |
| Password reset, Google OAuth, PDF reports, workflow-specific forms | Not started (documented as planned) | docs/KNOWN_LIMITATIONS.md |
| Docker / CI | Implemented, not run | Dockerfile, compose, ci.yml |

## Known bugs / risks
0. ~~FIXED 2026-11-27~~ **SECURITY (high): `GET /api/auth/me` returns the full User row — `passwordHash`, `totpSecretEncrypted` (admin TOTP secret), `failedLoginCount`, etc.** Cause: `server/auth.ts` `authenticate` sets `req.user = session.user` unfiltered. Fix: `select` safe fields in the session query.
0b. ~~FIXED~~ (`.dockerignore` added; context 453 MB → 35 KB, rebuild 22 s) No `.dockerignore` → 453 MB context incl. Windows `node_modules` copied into build stage (slow; risk of wrong native binaries).
1. ~~FIXED~~ Offline sync always fails (verified: server returns 400 `idempotencyKey` required) (missing `idempotencyKey`) — high, demo-visible.
2. ~~FIXED~~ (draft no longer stores confirmation; sync shows summary + explicit confirm dialog) Draft can be saved with `explicitConfirmation: true` without ticking the confirm box, then synced without re-review — safety-gate gap.
3. Voice capture is implemented, but a real human microphone test in regular Chrome is still required.
4. Every activity flags `householdCode` missing → clarification always shown, even for aggregate counts.
5. Save generates a fresh idempotency key per click → retry after a network error can duplicate.
6. `visitDate` always `now`; per-activity dates ignored on save.
7. Dashboard API errors silently render empty zeros; logout failure leaves UI signed in.
8. ~~FIXED 2026-11-29~~ Dashboard language selection now persists through `PATCH /api/profile/language`.
9. `ConfirmationEvent.summaryHash` stores the idempotency key, not a hash.
10. No `.env`; server won't start until created.
11. `docs/RELEASE_READINESS.md` and parts of `KNOWN_LIMITATIONS.md` still need a final refresh for the latest Docker/local-AI verification.

## Prioritized remaining work
0. ~~Start Docker Desktop's Linux engine; rerun `docker compose up --build -d app`; verify `/api/health` reports `providerMode: "local-ai"`.~~ done.
  0a. ~~When internet is good, ask user before running `docker compose up --build -d stt`; verify `http://localhost:8001/health` lists `hi` and `te`.~~ done.
  0b. ~~Ask user before step 3; add a progress indicator for long extractions.~~ done for Ollama-only flow. Benchmark comparison remains inconclusive because the runner emitted no usable rows.
  0c. Refresh and human-test the updated wait state and real voice in regular Chrome; revisit benchmark execution only if needed. **Pending: Chrome was unavailable to computer-use controls.**
1. ~~Bring up DB + verify core slice~~ done (API level).
1a. ~~auth/me leak, .dockerignore~~ done.
2. ~~offline sync + confirmation gate~~ done. Remaining: click-through test in a real browser; confirm SW registration in regular Chrome (fails only inside the Claude browser pane — plain fetch of /sw.js works there).
3. ~~Web Speech mic capture + read-back~~ done; needs a human speech test in Chrome (en/hi/te).
4. Authenticated Playwright e2e for the core slice.
5. Clarification polish (aggregate activities shouldn't demand household code); Hindi/Telugu number words.
6. Minimal i18n for key worker-flow strings (hi, te).
7. Demo script + README update; refresh docs.

## Latest handover — 2026-11-29

Synthetic PDF fixtures for resume-review testing are available at:

- `tests/fixtures/resumes/asha-matching-resume.pdf` — designed to match ASHA/community-health field-worker criteria.
- `tests/fixtures/resumes/unrelated-resume.pdf` — deliberately unrelated graphic-design profile.

Verification output: both files were created successfully; sizes were 1,333 bytes and 1,261 bytes, under the 200 KB upload limit. `pdftotext` was not installed, but the files are plain text PDFs using the operators handled by `server/resume.ts`. Next exact step: upload each fixture as a worker, then use the admin worker-details Review action and compare the local Ollama advisory results.

## Latest implementation session — 2026-11-29

- Persisted worker language changes through validated `PATCH /api/profile/language` and added feedback in the dashboard.
- Added a worker-facing CSV download link for confirmed visits.
- Added a worker-facing account-deletion request control with confirmation and status feedback; it remains an operator-reviewed request and does not delete data immediately.
- Corrected `ConfirmationEvent.summaryHash` to store a SHA-256 hash of the transcript and structured activities rather than the idempotency key.
- Verification: `npx vitest run --pool=threads --maxWorkers=1` passed 9/9; `npm run check` passed; `npm run build` passed; Docker app rebuilt and restarted; no pending migrations; health checks passed with local-AI mode and STT `indic:["hi","te"]`.
- Exact next step: perform the remaining authenticated browser click-through in regular Chrome, then refresh release-readiness documentation.

## GitHub publication — 2026-11-29

- Published the current project to the public repository `https://github.com/DaripineniTeja/Ashavaani_Hackathon.git`.
- Branch `main`, initial commit `7d6ceac`: `Initial AshaVaani hackathon implementation`.
- Push verification: local branch reports `main...origin/main` with no working-tree changes.
- Publication safety: `.env` is ignored; only `.env.example` is tracked; no private-key/API-token patterns were found in staged files; the local MP4 artifact is ignored.
- Next: continue QA Phase 0 from the clean GitHub-backed checkout.

## Vercel deployment probe — 2026-11-29

- Temporary anonymous deployment created: `https://rapid-ruby-0d17nvr.tmp.now`.
- Vercel local build completed successfully and reported `READY`.
- Anonymous HTTP verification returned `403 Forbidden`; the deployment is not claimed and expires in 60 minutes. `/api/health` is unavailable because the current repository has no Vercel API configuration.
- Full live E2E requires authenticated Vercel deployment plus separately hosted Express API, PostgreSQL, Whisper STT and Ollama services. Next action is interactive `vercel login`; do not put secrets in source control.

## Authenticated Vercel frontend deployment — 2026-11-29

- Added `vercel.json` with `outputDirectory: dist/client` for the current Vite build layout.
- Authenticated Vercel frontend deployment verified at [https://client-iota-five-24.vercel.app](https://client-iota-five-24.vercel.app); `vercel curl` returned the AshaVaani HTML successfully.
- This deployment is frontend-only. `/api/*` routes, PostgreSQL, Whisper STT and Ollama are not hosted by it, so it is not yet a full live E2E environment.
- The original `ashavaani-hackathon` Vercel project remains present; its first deployment had a 404 due to the output-directory mismatch. An extra `client` project was created by the direct static deployment; do not remove it without explicit approval.
- Next: host the API and dependencies separately, configure the API origin, then run live Preview E2E testing.

## Requested Vercel URL — 2026-11-29

- Vercel project renamed to `ashavaani-wisprhackathon`.
- Requested URL assigned and verified: [https://ashavaani-wisprhackathon.vercel.app](https://ashavaani-wisprhackathon.vercel.app).
- Vercel CLI returned the AshaVaani homepage HTML through the protected deployment. Deployment Protection requires the user's Vercel session; this remains a frontend-only deployment without `/api/*`.
- `.env*` was added to `.gitignore` by Vercel setup; no environment values were committed.

## Vercel registration/Admin UX fix — 2026-11-29

- Root cause: the Vercel site is frontend-only; `/api/auth/register` has no hosted backend, producing the screenshot's generic request error.
- Added visible `Admin login` navigation and homepage action pointing to `/admin-login`.
- Added optional `VITE_API_ORIGIN` configuration for a future hosted API and a clearer error when no API is connected.
- Verification: `npm run check` passed, `npm run build` passed, Vitest passed 9/9, and the newest Vercel deployment returned updated AshaVaani HTML through authenticated CLI verification.
- Current use: registration, Admin login, voice, database, and AI work at `http://localhost:4000`; Vercel remains frontend-only until the API/services are hosted.

## End-to-end guide deliverables — 2026-11-29

- Added `docs/ASHAVAANI_END_TO_END_GUIDE.md` as the complete editable source guide.
- Added `docs/ASHAVAANI_END_TO_END_GUIDE.html` as the themed printable layout.
- Added `docs/ASHAVAANI_END_TO_END_GUIDE.pdf` as the final 10-page A4 PDF.
- PDF verification: rendered successfully with installed Chrome; title and A4 dimensions verified with `pdfinfo`; cover visually inspected. The guide includes the GitHub repository, Vercel frontend URL, local URLs, architecture, every implemented feature, security controls, test evidence, limitations, release decision, and winning demo script.
- Public-safety choice: no password or TOTP secret is printed in the guide; synthetic credentials are obtained from the local seed command.

## PDF presentation cleanup — 2026-11-29

- Removed the `Manual validation` and `Backlog` cards from the PDF's release-honesty page.
- Regenerated and verified the 10-page A4 PDF; title and dimensions remain correct, and the file is now 175,392 bytes.

## YouTube demo video — 2026-11-29

- Captured 11 local Chrome screens using synthetic data and generated `artifacts/youtube-demo/AshaVaani-YouTube-Demo.mp4`.
- Verified output: H.264, 1920x1080, 55.04 seconds, 571,489 bytes; thumbnail at `artifacts/youtube-demo/AshaVaani-YouTube-Thumbnail.jpg`.
- Screens include public product pages, registration, login, worker dashboard, one-question flow, captured-answer review, Admin login, Admin dashboard, and worker details.
- The slow Ollama extraction result was intentionally not fabricated; a real voice/extraction clip remains a short manual recording opportunity.

## Hackathon submission package — 2026-11-29

- YouTube submission video: `artifacts/youtube-demo/AshaVaani-YouTube-Submission.mp4`.
- Video evidence: genuine local worker interaction plus verified product screens; H.264, 1920x1080, 73.76 seconds, 1,460,005 bytes, below the 3-minute requirement.
- Pitch deck: `docs/ASHAVAANI_PITCH_DECK.pdf` with editable source `docs/ASHAVAANI_PITCH_DECK.html`; 8-page A4 PDF, 192,908 bytes.
- GitHub submission URL: `https://github.com/DaripineniTeja/Ashavaani_Hackathon`.
- The YouTube URL cannot be created automatically without the user's YouTube account authorization. Upload the MP4 as Unlisted/Public and paste the resulting URL into the form.
