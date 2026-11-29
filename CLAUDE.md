# CLAUDE.md — AshaVaani

Read `HANDOVER.md` first (current state + next steps), then `PROJECT_STATUS.md`. Deeper docs live in `docs/`.

## What this is
AshaVaani: multilingual, voice-first visit-documentation prototype for ASHA workers (Wispr hackathon, Round 2). Synthetic data only. Never diagnoses, prescribes or claims compliance — keep that framing in all UI/docs text.

## Stack
- Frontend: React 19 + Vite 7 + React Router 7, Tailwind 4 (imported, but styling is hand-written CSS in `src/styles.css`). Single-file UI in `src/App.tsx`.
- Backend: Express 5 (`server/index.ts`, all routes in one file), run with `tsx` (no compile step).
- DB: PostgreSQL via Prisma 6.12 (`prisma/schema.prisma`, one migration `20261127000100_init`, `prisma/seed.ts`).
- Validation: Zod 4 (`server/schemas.ts`), shared shapes duplicated as TS types in `App.tsx`.
- Auth: Argon2id passwords, opaque session token in `av_session` HttpOnly cookie (SHA-256(secret:token) stored), admin TOTP via otplib.
- Offline: IndexedDB (`idb`) drafts encrypted with PBKDF2→AES-GCM (`src/offline.ts`); `public/sw.js` caches shell only, never `/api/`.
- Speech-to-text: `stt/` = Python faster-whisper (`small`, CPU int8, model baked into image) + FastAPI, compose service `stt` (127.0.0.1:8001). Node proxies audio via `POST /api/voice/transcribe` (raw body, worker-only, 20/min). Pins that matter: `av==13.1.0` (PyAV 19 breaks faster-whisper 1.1.1), `requests` (no longer pulled by huggingface-hub). Uses `hotwords` per language, NOT `initial_prompt` (prompt gets copied into transcripts in noise).
- Mic capture: `src/recorder.ts` (getUserMedia with noiseSuppression/echoCancellation/autoGainControl → high-pass 90 Hz → ×3 gain → limiter → MediaRecorder; level meter) and `src/MicCapture.tsx` (mic picker, meter, quiet warning, Whisper upload; falls back to browser Web Speech `src/speech.ts` when `STT_URL` unset).
- Speech routing: `hi`/`te` use IIT Madras Speech Lab fine-tuned Whisper (`vasista22/whisper-{hindi,telugu}-small`, Apache-2.0), converted to CTranslate2 int8 in the `convert` stage of `stt/Dockerfile` (`stt/convert.py`, generates the missing tokenizer.json); other languages use general Whisper. Lazy-loaded per language. `INDIC_SIZE` build arg (medium needs ~6 GB RAM to convert).
- Extraction: `server/extract.ts` — Claude API (`claude-opus-5-5`, effort medium, `betaZodOutputFormat` structured output, server-side fallbacks `"default"`) when `ANTHROPIC_API_KEY` is set; returns every point (12 categories incl. `OTHER`) with verbatim `sourceText`; result re-validated by `extractionSchema`. Falls back to the regex demo extractor `server/voice.ts` on missing key or any Claude error. Transcript text (not audio) goes to Anthropic; never log transcripts.
- The Claude desktop browser pane BLOCKS microphone access — test voice in regular Chrome/Edge.
- Tests: Vitest (`tests/unit`), Playwright + axe (`tests/e2e`, public pages only), k6 (`performance/smoke.js`).

## Commands
```
npm run dev          # api :4000 (tsx watch) + web :5173 (vite, proxies /api)
npm run check        # tsc -b
npm test             # vitest unit
npm run build        # tsc -b && vite build -> dist/client
npm run test:e2e     # playwright (starts vite only; no API/DB)
npm run db:generate | db:migrate | db:migrate:dev | db:seed
docker compose up --build   # app :4000 + postgres 17; then: docker compose exec app npm run db:seed
```
Server requires env: `DATABASE_URL`, `SESSION_SECRET` (>=32 chars); optional `STT_URL`, `ANTHROPIC_API_KEY` (compose reads it from the project `.env`). Copy `.env.example` → `.env` (no `.env` exists yet).

## Conventions / rules
- Not a git repo. Do not `git init`/commit without asking the user.
- Code style is dense one-liners (esp. `App.tsx`); match it in small edits, don't reformat whole files.
- Server is the trust boundary: every write goes through a Zod schema + `authenticate` + `requireRole`; worker queries always filter by `req.user.id`.
- Visits are saved only via `POST /api/visits/confirm` with `explicitConfirmation: true` and a UUID `idempotencyKey`, inside `db.$transaction` (visit + ConfirmationEvent + AuditEvent).
- Audit metadata must not contain transcripts or health narratives.
- Demo mode message must stay exactly: "Provider key not configured. Demo mode is enabled." (e2e test asserts it).
- Never print or commit real secrets. Seed credentials are printed only by `npm run db:seed`.
- Don't change the stack or add packages without the user's approval.
- Update `PROJECT_STATUS.md` and `HANDOVER.md` at the end of each work session.
