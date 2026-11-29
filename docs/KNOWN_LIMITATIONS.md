# Known limitations

- Speech recognition: local faster-whisper service (`stt/`, model `small`, CPU int8) via `POST /api/voice/transcribe`; browser Web Speech API only as fallback when `STT_URL` is unset. Whisper `small` is good for English/Hindi, weaker for Telugu; `medium` is more accurate but ~3× slower on CPU. Not real-time: text appears after the worker stops recording (≈2–8 s on a laptop CPU). Offline speech is not claimed. Read-back uses `speechSynthesis` in English.
- Demo extraction understands English, Hindi and Telugu keywords and number words 1–10 only.
- All 22 scheduled Indian languages are configurable, but most are untested or simulated.
- Docker/PostgreSQL execution is not currently available on the implementation host.
- Browser E2E is now available through downloaded Playwright Chromium and covers public/mobile/accessibility flows; authenticated database-backed E2E remains blocked by the absence of PostgreSQL/Docker.
- This prototype is not medical advice, a government-system integration or a compliance certification.
- Password-reset delivery, Google OAuth and external speech/AI providers require production credentials and infrastructure.
- MFA setup/recovery UX, supervisor UI, PDF reports, password-reset delivery, conflict-resolution UI and all workflow-specific clinical forms are planned rather than complete.
