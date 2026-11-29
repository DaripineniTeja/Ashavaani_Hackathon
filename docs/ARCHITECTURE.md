# Architecture

AshaVaani is a mobile-first React single-page application backed by an Express API and PostgreSQL through Prisma. The browser uses `/api` only; Prisma is never exposed to the client.

The voice pipeline is adapter-based: transcription → language detection → intent classification → structured extraction → Zod validation → clarification/correction → explicit confirmation → server transaction. Demo adapters are deterministic and do not call external providers.

Protected offline drafts live in IndexedDB as AES-GCM ciphertext. The service worker caches only the public application shell and never API responses. Synchronisation revalidates the session, uses an idempotency key and rejects version conflicts.

Authorization is enforced in API middleware and again in record queries. Administrator role does not imply unrestricted beneficiary-record access.
