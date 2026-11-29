import { openDB } from 'idb';

export type OfflineDraft = { id: string; iv: number[]; ciphertext: number[]; createdAt: string; status: 'pending' | 'synced' };
const db = openDB('ashavaani-protected', 1, { upgrade(database) { database.createObjectStore('drafts', { keyPath: 'id' }); } });

async function deriveKey(passphrase: string) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: new TextEncoder().encode('ashavaani-device-draft-v1'), iterations: 150_000, hash: 'SHA-256' }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function saveEncryptedDraft(id: string, payload: unknown, passphrase: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await deriveKey(passphrase), new TextEncoder().encode(JSON.stringify(payload)));
  await (await db).put('drafts', { id, iv: [...iv], ciphertext: [...new Uint8Array(ciphertext)], createdAt: new Date().toISOString(), status: 'pending' });
}

export async function listDrafts(): Promise<OfflineDraft[]> { return (await db).getAll('drafts'); }
export async function readDraft(draft: OfflineDraft, passphrase: string) {
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(draft.iv) }, await deriveKey(passphrase), new Uint8Array(draft.ciphertext));
  return JSON.parse(new TextDecoder().decode(plain));
}
export async function deleteDraft(id: string) { await (await db).delete('drafts', id); }
