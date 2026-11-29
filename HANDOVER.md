# HANDOVER — AshaVaani

## Session log
### 2026-11-27 — Codex continuation: app rebuild blocked by Docker engine
- Read `HANDOVER.md`, `PROJECT_STATUS.md`, and `CLAUDE.md` before acting.
- Compared current files with the paused handover: `docker-compose.yml`, `server/extract.ts`, and `server/index.ts` contain the documented Ollama fallback (`qwen2.5:3b` via `host.docker.internal`); `server/voice.ts` matches the documented multilingual keyword fallback. `PROJECT_STATUS.md` was stale (pre-Ollama wording and 6/6 test count).
- Attempted the approved next step: `docker compose up --build -d app` ❌ blocked because Docker Desktop's Linux engine is unavailable: `failed to connect to the Docker API at npipe:////./pipe/dockerDesktopLinuxEngine; check if the path is correct and if the daemon is running`.
- Verification still possible outside Docker: `npm run check` ✅; `npm test` ✅ (`2` files, `9/9` tests).
- No application code changed. No secrets printed.

### 2026-11-27 — App rebuilt with local AI
- User ran the command from the project directory: `docker compose up --build -d app` ✅.
- User verified `Invoke-WebRequest -UseBasicParsing http://localhost:4000/api/health | Select-Object -ExpandProperty Content` ✅ with exact output: `{"status":"ok","providerMode":"local-ai","message":"Local AI mode: speech and visit notes are processed on this computer."}`.
- The next step is the user-gated STT rebuild when internet is good: ask before running `docker compose up --build -d stt`, then verify port 8001 `/health` lists `hi` and `te`.

### 2026-11-27 — STT Indic model rebuild completed
- `docker compose up --build -d stt` ✅. The image built and the STT container was recreated and started.
- `Invoke-WebRequest -UseBasicParsing http://localhost:8001/health | Select-Object -ExpandProperty Content` ✅.
- Exact response: `{"status":"ok","model":"small","indic":["hi","te"]}`.
- Next step, awaiting user approval: compare `gemma3:4b` vs `qwen2.5:3b` with `tests/manual/extract-bench.ts`, tune local extraction speed/quality, and add a progress indicator for long extractions.

### 2026-11-27 — Ollama-only optimization pass
- User approved step 3 but requested Ollama only; kept `qwen2.5:3b` as the active model. `gemma3:4b` was not installed, so no model switch or Compose change was made.
- Added a visible extraction wait state in `src/App.tsx`: `Processing · local AI may take up to two minutes`, so workers are not left wondering whether a long CPU extraction is stuck.
- Existing benchmark command was attempted with `OLLAMA_MODEL=qwen2.5:3b`, but this environment emitted no usable benchmark rows; no extraction prompt/model settings were changed on that basis.
- Verified: `npm run check` ✅; `npm run build` ✅; `npx vitest run --pool=threads --maxWorkers=1` ✅ (`2` files, `9/9` tests).
- Exact build output: `dist/client/assets/index-Cahr1vTW.js 300.40 kB | gzip: 95.92 kB`; exact test result: `Test Files 2 passed`, `Tests 9 passed (9)`.
- Next step: human-test the updated long-extraction state and real voice in regular Chrome; if desired, revisit benchmark execution separately without changing the Ollama-only choice.

### 2026-11-27 — Chrome human-test attempt
- Attempted to open `http://localhost:4000` in regular Chrome through computer-use controls, but Chrome was not connected/available (`Browser is not available: chrome`). The in-app browser is unsuitable for this test because it blocks microphone access.
- No additional code changes. Next exact step: open regular Chrome manually, visit `http://localhost:4000`, sign in as the demo worker, start a voice visit, choose English/Hindi/Telugu, speak a short synthetic visit summary, and confirm the transcript plus extraction review.

### 2026-11-27 — Stale microphone selection fix
- User screenshot showed `The selected microphone is no longer available. Choose another one.` while the modal still held a persisted microphone ID.
- Root cause: `src/MicCapture.tsx` loaded the saved `deviceId` from localStorage but only cleared it after a failed recording; device removal/change before capture left the stale ID selected.
- Fix: when refreshed microphone devices no longer contain the saved ID, clear the saved selection, switch to System default, and show a recovery message.
- Verified: `npm run check` ✅; `npm run build` ✅; `npx vitest run --pool=threads --maxWorkers=1` ✅ (`2` files, `9/9` tests); `docker compose up --build -d app` ✅; `/api/health` ✅ with `{"status":"ok","providerMode":"local-ai","message":"Local AI mode: speech and visit notes are processed on this computer."}`.
- Next exact step: refresh the app in regular Chrome and retry voice capture; if the headset is reconnected later, choose it again from the microphone list.

### 2026-11-27 — Built-in microphone capture fix
- User clarified that voice capture must work without earphones. The screenshot showed `LISTENING` but an empty level meter and the quiet-input warning.
- Updated `src/recorder.ts` to explicitly resume the Web Audio `AudioContext` before connecting the microphone pipeline. This addresses Chrome contexts that remain suspended, causing silent analyser/recorded output even after permission succeeds.
- Verified: `npm run check` ✅; `npm run build` ✅; `npx vitest run --pool=threads --maxWorkers=1` ✅ (`2` files, `9/9` tests); `docker compose up --build -d app` ✅; `/api/health` ✅ with `{"status":"ok","providerMode":"local-ai","message":"Local AI mode: speech and visit notes are processed on this computer."}`.
- Next exact step: refresh `http://localhost:4000` in regular Chrome and test with the laptop’s built-in microphone, without earphones.

### 2026-11-27 — Limited UI languages to project scope
- User requested removing all languages other than the supported project languages.
- Updated `src/App.tsx` language options and the public Languages page to expose only English (`en-IN`), Hindi (`hi-IN`), and Telugu (`te-IN`). Existing STT and extraction behavior for those three is unchanged.
- Verified: `npm run check` ✅; `npm run build` ✅; `npx vitest run --pool=threads --maxWorkers=1` ✅ (`2` files, `9/9` tests); `docker compose up --build -d app` ✅; `/api/health` ✅ with `providerMode:"local-ai"`.
- Next exact step: refresh the app to see the three-language selector.

### 2026-11-29 — Accessibility and registration tranche
- Implemented menu auto-close after navigation and sign-out.
- Added password show/hide controls with animated eye styling on registration and login forms.
- Registration now shows `Successfully registered. Your request will be reviewed by an administrator.`, disables the submitted form/button, and the server rejects duplicate email requests with HTTP 409.
- Admin provider status is now dynamic: it reports local Ollama extraction + Whisper when `/api/health` reports local AI, instead of the stale `Deterministic demo adapter / Not configured` label.
- Verified: `npm run check` ✅; `npx vitest run --pool=threads --maxWorkers=1` ✅ (`2` files, `9/9` tests); `npm run build` ✅; `docker compose up --build -d app` ✅; `/api/health` ✅ with `providerMode:"local-ai"`.
- Not implemented yet: PDF resume upload/size validation and local AI resume scoring; these require a persistence/storage design and PDF text extraction approach. Detailed admin worker/visit management and the structured questionnaire/read-back workflow remain next.
- Accessibility note: the manual text alternative remains visible and keyboard-accessible; hiding it from workers would remove an important fallback and conflict with the project's accessibility goals.

### 2026-11-29 — Zero-cost account security flow
- User chose the zero-cost local-demo approach: no external email provider; verification and approval/rejection messages are represented by in-app links/notifications.
- Added migration `20261129000100_account_security`: email verification token fields, rejection reapply date, and `Notification` records.
- Registration now creates a single-use 24-hour verification link and displays it as the local demo email. `/api/auth/verify-email` marks the address verified.
- Worker login now requires verified email; rejected workers receive a reapply-after date. Admin approval/rejection creates an in-app notification.
- Added worker Authenticator MFA enrollment (`/api/auth/mfa/setup`, `/api/auth/mfa/confirm`) and required TOTP on every subsequent login once enabled. Dashboard now shows MFA setup and account notifications.
- Seeded demo worker is marked email-verified so existing local demo login remains usable.
- Verification: `npm run db:generate` ✅; `npm run check` ✅; `npm run build` ✅; `npx vitest run --pool=threads --maxWorkers=1` ✅ (`2` files, `9/9` tests); Docker migration applied ✅; seed rerun ✅; `/api/health` ✅ with `providerMode:"local-ai"`.
- Item 5 remains unspecified by the user. External email delivery is intentionally not implemented until an SMTP/API provider is selected.

### 2026-11-29 — Verification-link recovery
- User could not see the verification link because the registration page was running an older cached client build. Added `/resend-verification` with `POST /api/auth/resend-verification` so a pending worker can generate a fresh local demo link without registering again.
- Rebuilt app and verified: `npm run db:generate` ✅; `npm run check` ✅; `npm run build` ✅; `npx vitest run --pool=threads --maxWorkers=1` ✅ (`2` files, `9/9` tests); `/api/health` ✅ local-AI mode.

### 2026-11-29 — Pending registration status message
- Updated worker login so a valid `PENDING` registration now displays: `Your registration is still under administrator review. You will be able to sign in after it is approved.` instead of the generic invalid-credentials message.
- Verified: `npm run check` ✅; `npm run build` ✅; `npx vitest run --pool=threads --maxWorkers=1` ✅ (`2` files, `9/9` tests); Docker app rebuilt ✅; `/api/health` ✅ local-AI mode.

### 2026-11-29 — Guided visit questions and automatic read-back
- Added a compact guided-question disclosure to the voice capture workflow: household/beneficiary, activity or observation, quantity, date, and referral destination.
- Added automatic speech read-back when local extraction opens the review screen. The existing `Read back aloud` button remains available for replay; the worker still reviews and explicitly confirms before saving.
- Kept the editable transcript and encrypted offline draft path unchanged. No diagnosis, prescription, or external email behavior was added.
- Verified: `npm run check` ✅; `npm run build` ✅; `npx vitest run --pool=threads --maxWorkers=1` ✅ (`2` files, `9/9` tests).
- Rebuilt app: `docker compose up --build -d app` ✅; exact image build output included `dist/client/assets/index-Ba9kr1-1.js 306.96 kB | gzip: 97.43 kB`.
- Health verification: `curl.exe --max-time 10 http://localhost:4000/api/health` ✅ → `{"status":"ok","providerMode":"local-ai","message":"Local AI mode: speech and visit notes are processed on this computer."}`.
- Next exact step: human-test in regular Chrome: record a short synthetic visit, confirm the question guide, verify automatic read-back, edit a field, and confirm/save. Resume PDF upload/scoring and detailed admin management remain separate backlog items.

### 2026-11-29 — Clear stale transcription errors after retry
- Fixed `src/MicCapture.tsx`: when a retry successfully returns transcript text, the previous `Speech service is not reachable`/transcription error is cleared before showing the success notice.
- Verified: `npm run check` ✅; `npm run build` ✅; `npx vitest run --pool=threads --maxWorkers=1` ✅ (`2` files, `9/9` tests).
- Rebuilt app: `docker compose up --build -d app` ✅; app container recreated and started.
- Health verification: `curl.exe --max-time 10 http://localhost:4000/api/health` ✅ → `{"status":"ok","providerMode":"local-ai","message":"Local AI mode: speech and visit notes are processed on this computer."}`.
- Next exact step: retry a failed-then-successful recording in regular Chrome and confirm only the success notice remains; then continue with the remaining backlog.

### 2026-11-29 — Beneficiary questions and stopped STT recovery
- Replaced the operational visit questions with beneficiary-focused prompts for name/age/household details, concerns or symptoms in the person’s own words, known conditions/allergies/medicines, relevant pregnancy/infant/vaccination details, and other health history. The UI explicitly says to record only what the person chooses to share and that the app does not diagnose or prescribe.
- Diagnosed the earphone transcription error: the selected external microphone was visible, but `wispr_hackathon-stt-1` was stopped with `Exited (255)`, so the app’s `STT_URL=http://stt:8000` was unreachable.
- Restarted the existing STT container successfully. Verified: `curl.exe --max-time 15 http://localhost:8001/health` → `{"status":"ok","model":"small","indic":["hi","te"]}`.
- Added a Compose dependency so `app` waits for healthy `stt` and `db` services. The attempted combined rebuild began re-downloading the already-built STT dependencies, so it was stopped; the app image had completed successfully and was started with `docker compose up -d app` against the healthy existing STT container.
- Final verification: `docker compose ps` showed app, db healthy, and STT healthy; `curl.exe --max-time 10 http://localhost:4000/api/health` → `{"status":"ok","providerMode":"local-ai","message":"Local AI mode: speech and visit notes are processed on this computer."}`.
- `npm run check`, `npm run build`, and `npx vitest run --pool=threads --maxWorkers=1` pass: 2 files, 9/9 tests.
- Next exact step: hard-refresh regular Chrome, test the connected earphone, and confirm the beneficiary question guide is appropriate. If STT later exits again, inspect `docker compose logs stt` before rebuilding.

### 2026-11-29 — PDF resume upload foundation
- Added required worker registration resume upload: browser accepts PDF only and enforces a 200 KB limit before submission.
- Server independently validates the file name, MIME type, decoded byte length, and `%PDF-` signature; invalid or oversized content is rejected even if client checks are bypassed.
- Stores the synthetic demo PDF as base64 metadata on the worker record (`resumeFileName`, type, size, upload time, content) and exposes filename/size to the admin registration review list. No external storage or email service was added.
- Added migration `20261129000200_worker_resume` and applied it successfully with `docker compose exec -T app npm run db:migrate`.
- Verified: `npm run db:generate` ✅; `npm run check` ✅; `npm run build` ✅; `npx vitest run --pool=threads --maxWorkers=1` ✅ (`2` files, `9/9` tests).
- Runtime: app image built and restarted; `docker compose ps` showed app, db, and STT running with STT healthy.
- Health: `curl.exe --max-time 10 http://localhost:4000/api/health` ✅ → `{"status":"ok","providerMode":"local-ai","message":"Local AI mode: speech and visit notes are processed on this computer."}`; STT → `{"status":"ok","model":"small","indic":["hi","te"]}`.
- Next exact step: register a synthetic worker with a small PDF in regular Chrome and confirm the admin sees the resume metadata. Then implement local Ollama resume scoring (Good/Better/Bad/Needs review) without auto-rejecting anyone.

### 2026-11-29 — Admin worker details and privacy-safe resume view
- Added an admin worker directory showing worker name, email, account status, email-verification status, and resume availability.
- Clicking a worker name or email opens a details card. The resume link opens the stored PDF through an admin-authenticated endpoint; passwords are never selected, returned, or displayed.
- Added `GET /api/admin/workers` with a safe Prisma select and `GET /api/admin/workers/:id/resume` protected by `authenticate` + `requireRole('ADMIN')`.
- Pending registration review now also displays verified/not-verified status and still provides Approve/Reject controls.
- Verified: `npm run check` ✅; `npm run build` ✅; `npx vitest run --pool=threads --maxWorkers=1` ✅ (`2` files, `9/9` tests).
- Deployed: `docker compose build app` + `docker compose up -d app` ✅; `docker compose ps` showed app, db, and healthy STT running.
- Health: `curl.exe --max-time 10 http://localhost:4000/api/health` ✅ → `{"status":"ok","providerMode":"local-ai","message":"Local AI mode: speech and visit notes are processed on this computer."}`.
- Next exact step: hard-refresh the admin portal, click a worker name/email, verify email status and open the resume. Then continue with admin removal controls and advisory resume scoring.

### 2026-11-29 — Advisory local AI resume scoring
- Added local Ollama resume review for admins. It extracts readable text from the stored synthetic PDF and asks the existing `qwen2.5:3b` model to assess ASHA role relevance using education, community/health outreach, communication, and language skills.
- Results are saved as score, rating (`GOOD`, `BETTER`, `NEEDS_REVIEW`, or `POOR`), concise summary, strengths, concerns, and review time. The admin can run the review again.
- Added clear safeguards: the prompt says not to infer protected traits, assess health, diagnose, prescribe, or make a hiring decision; the UI says scoring is advisory and never auto-rejects a worker.
- Added protected route `POST /api/admin/workers/:id/resume/score`; no resume text or password data is exposed to workers or logged.
- Added migration `20261129000300_resume_review` and applied it successfully with `docker compose exec -T app npm run db:migrate`.
- Verified: `npm run db:generate` ✅; `npm run check` ✅; `npm run build` ✅; `npx vitest run --pool=threads --maxWorkers=1` ✅ (`2` files, `9/9` tests).
- Runtime: app rebuilt/restarted; app health → `{"status":"ok","providerMode":"local-ai","message":"Local AI mode: speech and visit notes are processed on this computer."}`; STT health → `{"status":"ok","model":"small","indic":["hi","te"]}`.
- Next exact step: hard-refresh Admin, open a worker with a text-based synthetic PDF, click `Run local AI review`, and inspect the advisory rating. Then implement admin worker removal/suspension controls.

### 2026-11-29 — Admin controls, visit management, and recording progress save
- Added reversible worker access controls: Admin can suspend or restore a worker. Suspension revokes active sessions, blocks login with a clear suspension message, creates an in-app notification, and writes an audit event. No worker data is deleted.
- Added Admin confirmed-visit list and detail view. Admin can inspect worker, date, language, status, and structured activity fields, then cancel a visit. Cancellation preserves the visit and audit history instead of deleting it.
- Added `Save progress` during the pre-extraction voice workflow. It encrypts the current transcript locally as a progress-only draft; it is never submitted automatically. Opening the draft decrypts the saved text for reuse in a later visit.
- Human test step: use Admin with a synthetic text-based PDF, open a worker, click `Run local AI review`, confirm the advisory rating, then test suspend/restore and cancel a synthetic visit. This cannot be fully verified headlessly without an authenticated browser interaction.
- Verified: `npm run check` ✅; `npm run build` ✅; `npx vitest run --pool=threads --maxWorkers=1` ✅ (`2` files, `9/9` tests).
- Deployed: `docker compose build app` + `docker compose up -d app` ✅; database reported `No pending migrations to apply`; app/db/STT running and STT healthy.
- Health: app → `{"status":"ok","providerMode":"local-ai","message":"Local AI mode: speech and visit notes are processed on this computer."}`; STT → `{"status":"ok","model":"small","indic":["hi","te"]}`.
- Security check: unauthenticated `GET /api/admin/workers` returned `HTTP/1.1 401 Unauthorized`.
- Next exact step: hard-refresh Admin and perform the manual click-through for resume review, worker suspend/restore, and visit detail/cancel; then continue with final accessibility/security polish.

### 2026-11-29 — Resume Review unavailable because Ollama was stopped
- Diagnosed the Admin Review report: Docker returned `connection refused` to `host.docker.internal:11434`; the host port `127.0.0.1:11434` was also not listening. The Review button/API had no local model service to call.
- Started the already-installed Ollama server with `OLLAMA_HOST=0.0.0.0:11434` so Docker can reach it. The host model list includes `qwen2.5:3b`.
- Verified Docker-to-Ollama connectivity: `qwen2.5:3b` `/api/generate` returned HTTP 200 with `"response":"OK"`.
- No application code or secrets changed in this recovery. The Admin flow remains: click `Review` to open worker details, then click `Run local AI review`.
- Next exact step: hard-refresh `http://localhost:4000/admin`, open a worker with a text-based PDF, click `Run local AI review`, and wait for the local CPU model to finish.

### 2026-11-29 — Worker verification redirect and one-question voice flow
- Fixed the verification/login redirect: `/login` no longer trusts an existing admin cookie to redirect immediately to `/admin`. It now shows the login form so a worker can switch accounts, and successful login explicitly navigates to `/dashboard`; admin login still navigates to `/admin`.
- Reworked voice capture into a one-question-at-a-time guided questionnaire. Questions cover beneficiary identity/age/household code, concern or symptoms in the person’s own words, relevant history/conditions/allergies/medicines, pregnancy/infant/vaccination/nutrition details, and referral/follow-up destination.
- Each answer can be spoken or typed, then the worker presses `Next question`. The final screen shows all captured answers for review before local extraction. `Save progress` encrypts the current answers locally.
- Guidance explicitly says to record only volunteered information and not diagnose. The existing structured review, automatic read-back, and explicit confirmation remain after extraction.
- Verified: `npm run check` ✅; `npm run build` ✅; `npx vitest run --pool=threads --maxWorkers=1` ✅ (`2` files, `9/9` tests).
- Deployed: `docker compose build app` + `docker compose up -d app` ✅; app health → `{"status":"ok","providerMode":"local-ai","message":"Local AI mode: speech and visit notes are processed on this computer."}`; STT health → `{"status":"ok","model":"small","indic":["hi","te"]}`.
- Next exact step: hard-refresh regular Chrome, open the email verification link while an admin session exists, confirm it shows worker login, then test all questionnaire steps in English/Hindi/Telugu.

### 2026-11-27 — Claude Code recovery assessment (no app code changed)
- Previous agent built the whole project on 2026-11-27 between ~11:18 and 11:41 IST (file mtimes). Last edits: `server/index.ts` + `server/workflows.ts` (11:40), `src/App.tsx` (11:38), then `package.json`/lockfile/.gitignore (11:41, dependency pinning for `npm audit`). Last recorded e2e run passed. No git history, no handover notes from that agent; exact intended next step unknown.
- This session ran: `npm run check` ✅, `npm test` 6/6 ✅, `vite build` ✅ (to scratch dir; `dist/` untouched). Found Docker daemon running (previously reported unavailable).
- Created `CLAUDE.md`, `PROJECT_STATUS.md`, this file. No other files modified.

### 2026-11-27 ~12:36 IST — Docker run + flow verification (no app code changed)
- `docker compose up --build -d` → stack running (containers `wispr_hackathon-app-1`, `wispr_hackathon-db-1`, volume `wispr_hackathon_postgres_data`). Seeded. Still running at end of session.
- Worker + admin flows verified at API level; browser login → dashboard renders. Full results in PROJECT_STATUS.md.
- New findings: `/api/auth/me` leaks passwordHash + admin TOTP secret (HIGH); no `.dockerignore`; service worker fails to register in the browser pane.
- Test data now in DB: 1 confirmed visit for the demo worker; extra approved worker `newworker@demo.ashavaani.local`.
- To rebuild after code changes: `docker compose up --build -d`. To reset DB: `docker compose down -v` (destroys data; reseed after).

### 2026-11-27 — Fixes (user-approved)
- `server/auth.ts`: session lookup now `select`s safe user fields → `/api/auth/me` no longer leaks passwordHash/TOTP secret. Verified in Docker.
- `src/App.tsx`: offline draft stores `idempotencyKey` (= draft id) and no `explicitConfirmation`; sync decrypts, shows an activity summary in a confirm dialog, then posts with `explicitConfirmation: true` (falls back to draft id for older drafts); wrong passphrase gives a clear message; drafts list refreshes after save; dashboard reloads after sync.
- `.dockerignore` added.
- check ✅, unit 6/6 ✅, Docker rebuild ✅, API checks ✅. Not yet done: browser click-through of offline save→sync; e2e suite not re-run.
- Service worker: registration fails only in the Claude desktop browser pane ("unknown error when fetching the script") while `fetch('/sw.js')` returns 200 JS — likely pane limitation; verify in regular Chrome.

### 2026-11-27 — Voice input (user-approved)
- New `src/speech.ts`: Web Speech API dictation (continuous, interim results, language = dashboard language, friendly error messages) + `speechSynthesis` read-back.
- `VoiceWorkflow` (App.tsx): "Speak in <language>" button (disabled with typed fallback when unsupported), live interim text, final text appended to editable textarea, auto-stops on extract/close; "Read back aloud" on review screen (English).
- `server/voice.ts`: Hindi/Telugu number words 1–10, native-script digits, more Hindi/Telugu nouns (घरों, बच्चों, ఇళ్లకు, పిల్లలకు, टीका, టీకా…).
- Privacy page + docs/PRIVACY.md + KNOWN_LIMITATIONS.md now disclose that Chrome/Edge speech is sent to the browser vendor's online service.
- check ✅, unit 9/9 ✅, Playwright 6/6 ✅, Docker rebuilt ✅; browser pane shows mic + read-back buttons. NOT verified: actual spoken dictation or audible read-back (needs a human with a mic).

### 2026-11-27 — Robust mic + local Whisper (user-approved: server Whisper)
- User reported Chrome mic "not responding" with wired earphones. Likely cause: Web Speech API always uses the system default mic and gives no feedback. Replaced with own capture pipeline + local Whisper.
- Added `stt/` service (compose `stt`, image 1.69 GB), `POST /api/voice/transcribe`, `GET /api/voice/status`, `src/recorder.ts`, `src/MicCapture.tsx`; privacy text updated (audio only to own Whisper, not stored).
- Build fixes: added `requests`; pinned `av==13.1.0`. Switched initial_prompt → hotwords after prompt leakage in noise.
- Verified: check ✅, unit 9/9 ✅, all 3 containers healthy ✅, API transcription tests (see PROJECT_STATUS). NOT verified: real human voice through Chrome mic.
- If Hindi/Telugu accuracy is poor with real voices: set compose build arg `WHISPER_MODEL: medium` (~3× slower, ~1.5 GB more) and rebuild `stt`.

### 2026-11-27 — Multilingual accuracy (user-approved: Claude API extraction + Indic fine-tuned Whisper)
- User report: real-voice transcripts "very wrong", spoken points missing from the activity list, esp. non-English. Root causes: Whisper small weak on te/hi; regex extractor knows only 4 activity types.
- Added `server/extract.ts` (Claude structured extraction, 12 categories incl. OTHER, verbatim `sourceText`, fallback to regex), `@anthropic-ai/sdk` 1.14.0, dynamic provider banner (`/api/health`), review UI: category dropdown, notes, "You said" quote, remove point, Back to text.
- `stt/`: two-stage Dockerfile converting `vasista22/whisper-{hindi,telugu}-small`; per-language routing; `without_timestamps` for fine-tunes.
- Verified: check ✅, unit 9/9 ✅, Playwright 6/6 ✅. NOT verified yet: Claude extraction live (needs ANTHROPIC_API_KEY in `.env`), Indic model accuracy on real voices.

### 2026-11-27 — PAUSED by user (poor internet). Resume here.
- User has no paid Claude credit → chose FREE local AI: Ollama on host (`qwen2.5:3b`, pulled) via `OLLAMA_URL=http://host.docker.internal:11434` (compose). Engine order in `/api/voice/extract`: Claude (only if ANTHROPIC_API_KEY) → Ollama → regex demo. Docker→Ollama connectivity verified.
- Code done + typechecked (unit 9/9), but **app container NOT yet rebuilt with the Ollama code** → run `docker compose up --build -d app`.
- Local-AI benchmark (`tests/manual/extract-bench.ts`, run with `OLLAMA_URL=http://localhost:11434 npx tsx ...`), qwen2.5:3b on CPU, 70–110 s per visit (too slow):
  - English: 5/5 points ✅ (referral to PHC mislabelled as disease follow-up).
  - Telugu-English mix (romanised): 4/4 ✅.
  - Hindi: 3/4; "टीका" read as CHILD_HEALTH not immunisation; TB-referral point lost; invented a postnatal item ❌.
  - Telugu script: poor — dropped 8 houses + 2 vaccinations + Anganwadi referral ❌.
- Next options to discuss: try `gemma3:4b` (better Indic, ~3.3 GB, RAM-tight) or keep Claude path for when credit exists; speed up (smaller num_ctx, shorter prompt, keep model warm); show progress UI for long waits.
- Indic STT image build (`docker compose build stt`) was STOPPED mid-way (Hindi model converted; Telugu was converting). Rerun when online; running `stt` container is still the old Whisper-small image.

## Current state
Core vertical slice is coded end-to-end (login → text input → demo extraction → edit → confirm → transactional save → dashboard), and verified against PostgreSQL via Docker at API level. Voice: mic capture + local Whisper implemented (human speech test in Chrome pending). Offline draft sync fixed at code/API level (browser click-through pending).

## Exact next steps
1. Start Docker Desktop's Linux engine, then run `docker compose up --build -d app` and verify `GET http://localhost:4000/api/health` reports `providerMode: "local-ai"`.
2. When internet is good, and after user approval for the explicitly gated step, run `docker compose up --build -d stt`; verify `GET http://localhost:8001/health` lists `hi` and `te`.
3. Compare `gemma3:4b` with `qwen2.5:3b` using `tests/manual/extract-bench.ts`, tune prompt/`num_ctx`, and add a progress indicator for long extractions.
4. Human-test real voice in regular Chrome (not the Claude browser pane).

## Earlier completed / pending steps
1. ~~Run stack + walk flows~~ done. ~~auth/me leak, .dockerignore, offline sync~~ done.
2. Click-through offline save→sync in regular Chrome; confirm SW registers there.
3. ~~Web Speech capture~~ done. Human test: Chrome → http://localhost:4000 → worker login → Start voice visit → Speak in English/Hindi/Telugu → Extract.
4. Add authenticated Playwright spec (needs running API + seeded DB).
5. Update `docs/RELEASE_READINESS.md` / `KNOWN_LIMITATIONS.md` with real results.

## Open questions for the user
- Official Wispr hackathon problem statement, judging criteria and submission deadline/format (not in repo).
- Is a real speech provider (Wispr/Google/Bhashini) expected, or is browser speech + demo acceptable?
- Is a git repo / GitHub remote desired (CI workflow assumes one)?

### 2026-11-29 — Synthetic resume review fixtures
- Created two synthetic, text-based PDF resumes for testing the admin Review button:
  - `tests/fixtures/resumes/asha-matching-resume.pdf` — community-health/ASHA-aligned skills, multilingual outreach, household documentation, vaccination follow-up, nutrition education and referrals.
  - `tests/fixtures/resumes/unrelated-resume.pdf` — graphic-design experience with no community-health or field-outreach background.
- Both are intentionally fictional, contain no real personal data, and are well below the 200 KB upload limit.
- Verified by the generator: both PDFs were created successfully. PowerShell reported sizes of 1,333 bytes and 1,261 bytes respectively. The optional `pdftotext` command is not installed on this machine; the PDFs use plain text PDF operators so the app's existing extractor can read them.
- Exact next step: log in as a worker, upload each PDF from `tests/fixtures/resumes`, then log in as admin, open the worker details, and click Review to compare the advisory scores.

### 2026-11-29 — Remaining product polish
- Persisted worker language changes through validated `PATCH /api/profile/language` and added dashboard feedback.
- Added a visible confirmed-visit CSV download link and a worker account-deletion request control with confirmation; deletion remains operator-reviewed and is not immediate.
- Corrected confirmation audit integrity: `ConfirmationEvent.summaryHash` now stores SHA-256 of transcript plus structured activities, never the idempotency key.
- Verified: `npx vitest run --pool=threads --maxWorkers=1` 9/9, `npm run check`, `npm run build`, Docker rebuild/restart, and host health checks: app `providerMode: local-ai`; STT `model: small`, `indic: [hi, te]`.
- Exact next step: in regular Chrome, complete authenticated click-through for voice in English/Hindi/Telugu, resume review, suspend/restore, visit cancellation, offline draft restore/sync, language persistence, CSV download, and deletion request. Then refresh `docs/RELEASE_READINESS.md` and `docs/KNOWN_LIMITATIONS.md`.

### 2026-11-29 — Published to GitHub
- Initialized Git and published the current AshaVaani project to the user's public repository: `https://github.com/DaripineniTeja/Ashavaani_Hackathon.git`.
- Branch: `main`; initial commit: `7d6ceac` (`Initial AshaVaani hackathon implementation`).
- Safety verification before push: `.env` is ignored, only `.env.example` is tracked, no private-key/API-token patterns were found in staged files, and the local MP4 artifact is ignored.
- Exact next step: continue QA Phase 0 and then execute the automated/manual test plan from the clean `main` checkout.

### 2026-11-29 — Vercel deployment probe
- Created an anonymous temporary Vercel deployment to verify the current build: `https://rapid-ruby-0d17nvr.tmp.now`.
- Local Vercel build passed (`npm run build`); Vercel reported the deployment `READY`.
- The anonymous preview returned HTTP 403 from Vercel when checked without an authenticated claim, and `/api/health` is not available because this repository has no Vercel API configuration. This is therefore not yet a usable full end-to-end deployment; it is a temporary frontend/build probe that expires in 60 minutes.
- The CLI is installed (`65.9.0`) but not authenticated. Exact next step: run `vercel login` interactively, then choose whether to deploy a permanent frontend preview and separately host the Express/Postgres/Whisper/Ollama services required for full end-to-end testing.

### 2026-11-29 — Authenticated Vercel frontend deployment
- Vercel login succeeded for the user's account.
- Added `vercel.json` with `outputDirectory: dist/client` because the app's Vite build emits `dist/client`.
- A direct static deployment of the already-built `dist/client` output is live at `https://client-iota-five-24.vercel.app`; Vercel CLI verification returned the AshaVaani HTML successfully.
- This is frontend-only: `/api/*` is not deployed, so login, visits, AI extraction, STT and database flows still use the Docker deployment until the Express/Postgres/Whisper/Ollama services are hosted separately.
- Exact next step: host the API and dependencies, then configure the frontend API origin and run live E2E against a protected Preview environment. Do not delete the extra Vercel project without user approval.

### 2026-11-29 — Requested Vercel URL alias
- Renamed the Vercel project to `ashavaani-wisprhackathon` and assigned `https://ashavaani-wisprhackathon.vercel.app` to the verified frontend deployment.
- Vercel CLI verification returned the AshaVaani homepage HTML. Deployment Protection is enabled, so the account must be signed in to view it; `/api/*` remains unavailable because this is frontend-only.
- Vercel added `.env*` to `.gitignore`; no environment values were committed.
- Exact next step: host the API and dependencies separately before attempting full live E2E.

### 2026-11-29 — Vercel registration and Admin-login UX fix
- Root cause of the screenshot's `Request failed`: the Vercel deployment is frontend-only, so `/api/auth/register` returns no backend response. Local Docker registration remains the working full-stack path.
- Added a visible `Admin login` link in the navigation and a homepage Administrator login action for `/admin-login`.
- Added optional `VITE_API_ORIGIN` support so a future hosted API can be connected without changing source code; local same-origin behavior remains the default.
- Improved API errors to explain when the frontend deployment is not connected to a backend.
- Verified: `npm run check` passed; `npm run build` passed; Vitest 9/9 passed; newest Vercel frontend deployment was ready and the requested alias returned the updated AshaVaani HTML.
- Exact next step: use `http://localhost:4000` for registration/Admin/voice until the API and dependencies are hosted, then set Vercel `VITE_API_ORIGIN` to the hosted HTTPS API origin.

### 2026-11-29 — Professional end-to-end guide and PDF
- Created the detailed source guide `docs/ASHAVAANI_END_TO_END_GUIDE.md` covering the product story, complete feature inventory, architecture, worker/admin journeys, API surface, security, local runbook, GitHub/Vercel URLs, verification evidence, limitations, release decision, and judge-ready demo script.
- Created the professionally themed HTML/PDF guide: `docs/ASHAVAANI_END_TO_END_GUIDE.html` and `docs/ASHAVAANI_END_TO_END_GUIDE.pdf`.
- PDF verification: rendered successfully with installed Chrome; title `AshaVaani | End-to-End Hackathon Guide`; 10 pages; A4 size `595.92 x 842.88 pts`; cover visually inspected.
- The guide intentionally does not print passwords or TOTP secrets. It instructs the presenter to run the local seed command for synthetic credentials.
- Exact next step: use the PDF as the hackathon presentation/runbook, then continue hosting the API/dependencies and QA manual browser validation.

### 2026-11-29 — PDF presentation cleanup
- Removed the `Manual validation` and `Backlog` visual cards from the PDF release-honesty page at the user's request.
- Regenerated `docs/ASHAVAANI_END_TO_END_GUIDE.pdf` from the styled HTML source.
- Verified: title unchanged, 10 pages, A4 size `595.92 x 842.88 pts`; PDF size reduced from 180,430 to 175,392 bytes.
- Exact next step: use the revised PDF for the hackathon presentation.

### 2026-11-29 — YouTube demo video
- Verified local deployment health and captured 11 synthetic-data Chrome screens: public home, How it works, Privacy, registration, Admin login, Worker login, worker dashboard, guided questionnaire, captured-answer review, Admin dashboard, and Admin worker details.
- Created a 55-second YouTube-ready slideshow video: `artifacts/youtube-demo/AshaVaani-YouTube-Demo.mp4`.
- Video verification: H.264, 1920x1080, 55.04 seconds, 571,489 bytes. Created a thumbnail at `artifacts/youtube-demo/AshaVaani-YouTube-Thumbnail.jpg`.
- The Ollama extraction screen was not fabricated; the capture stopped before that slow local step completed. The video therefore shows the verified workflow screens and Admin pages only.
- Generated screenshots/scripts/media are ignored under `artifacts/`; no credentials or TOTP values were saved.
- Exact next step: use the MP4 as the visual YouTube demo, and if desired record a second short clip manually showing the real microphone and extraction wait state.

### 2026-11-29 — Submission package: YouTube demo and pitch deck
- Created `artifacts/youtube-demo/AshaVaani-YouTube-Submission.mp4` for the submission form. It combines a genuine Playwright-recorded local worker interaction with the verified local screens; no AI result was fabricated.
- Video verification: H.264, 1920x1080, 73.76 seconds, 1,460,005 bytes, under the required 3 minutes.
- Created `docs/ASHAVAANI_PITCH_DECK.html` and `docs/ASHAVAANI_PITCH_DECK.pdf`. PDF verification: title `AshaVaani Pitch Deck`, 8 pages, A4 size `595.92 x 842.88 pts`, 192,908 bytes.
- The GitHub URL is ready for item 1. The video must be uploaded to the user's YouTube account to obtain item 2's URL; the pitch deck PDF is ready for item 3.
- Exact next step: upload `AshaVaani-YouTube-Submission.mp4` to YouTube as Unlisted or Public, then paste the resulting youtu.be URL into the hackathon form.
