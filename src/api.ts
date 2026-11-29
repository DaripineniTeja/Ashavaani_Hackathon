export type User = { id: string; name: string; email: string; role: 'WORKER' | 'SUPERVISOR' | 'ADMIN'; preferredLanguage: string };

const viteEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;
const apiOrigin = viteEnv?.VITE_API_ORIGIN?.replace(/\/$/, '') ?? '';

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiOrigin}/api${path}`, { credentials: 'include', headers: { 'Content-Type': 'application/json', ...init?.headers }, ...init });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error ?? (response.status === 404 ? 'The API is not connected to this deployment. Use the local Docker app or configure VITE_API_ORIGIN.' : 'Request failed'));
  }
  return response.status === 204 ? undefined as T : response.json();
}
