import type { StartRequest } from '@cv-assistant/contract/payloads.ts';

/** Calls /api/start. Its answer is not validated yet: see parseStartResponse. */
export async function postStart(request: StartRequest, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(new URL('/api/start', import.meta.env.VITE_API_URL), {
    body: JSON.stringify(request),
    headers: { 'Content-Type': 'application/json' },
    method: 'POST',
    signal,
  });
  if (!response.ok) throw new Error(`/api/start answered ${String(response.status)}`);
  return response.json();
}
