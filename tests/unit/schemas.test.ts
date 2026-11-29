import { describe, expect, it } from 'vitest';
import { confirmVisitSchema, registerSchema } from '../../server/schemas.js';

describe('input validation', () => {
  it('rejects short passwords', () => expect(() => registerSchema.parse({ name: 'Asha Worker', email: 'a@example.com', password: 'short', preferredLanguage: 'hi-IN' })).toThrow());
  it('requires explicit confirmation', () => expect(() => confirmVisitSchema.parse({ idempotencyKey: crypto.randomUUID(), language: 'en-IN', transcript: 'visit', activities: [], explicitConfirmation: false })).toThrow());
  it('rejects invalid activity quantities', () => expect(() => confirmVisitSchema.parse({ idempotencyKey: crypto.randomUUID(), language: 'en-IN', transcript: 'visit', activities: [{ category: 'HOUSEHOLD_VISIT', quantity: 0 }], explicitConfirmation: true })).toThrow());
});
