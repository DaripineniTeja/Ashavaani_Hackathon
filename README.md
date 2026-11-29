# AshaVaani

AshaVaani is a multilingual, voice-first healthcare documentation prototype for ASHA workers. It uses synthetic data only. It does **not** diagnose, prescribe, replace clinical judgment, integrate with government systems or claim legal compliance.

## Working prototype slice

Worker login → language selection → demo/browser input → multi-activity extraction → clarification → correction → explicit confirmation → PostgreSQL transaction → record retrieval → encrypted IndexedDB draft and idempotent sync.

External speech/AI keys are optional. Without them the app says: “Provider key not configured. Demo mode is enabled.”

## Docker

```bash
docker compose up --build
```

Open `http://localhost:4000`. In another terminal, seed synthetic accounts:

```bash
docker compose exec app npm run db:seed
```

The seed command prints demo credentials and the administrator TOTP secret only to that terminal.

## Local development

Requirements: Node.js 22+, npm 11+, PostgreSQL 16+.

```bash
copy .env.example .env
npm install
npm run db:generate
npm run db:migrate:dev -- --name init
npm run db:seed
npm run dev
```

Frontend: `http://localhost:5173`; API: `http://localhost:4000`.

## Validation

```bash
npm run check
npm test
npm run build
npm run test:e2e
npm run security:audit
```

Playwright requires its Chromium runtime. k6 smoke test: `k6 run performance/smoke.js`.

## Security notes

Sessions use opaque random tokens; only salted hashes are stored. Cookies are HttpOnly, SameSite=Strict and Secure in production. Passwords use Argon2id. Protected routes enforce server roles, and visit queries are worker-scoped. Confirmed saves are transactional and idempotent. Offline drafts use PBKDF2-derived AES-GCM encryption and are never added to the service-worker cache.

The demo seed stores its TOTP secret directly in the development database despite the legacy field name `totpSecretEncrypted`; production must use envelope encryption or a secrets/KMS service. Do not deploy the bundled demo secrets or Compose passwords.

See `docs/` for architecture, privacy, security, testing, voice capability and release status.
