import type { StartRequest } from '@cv-assistant/contract/payloads.ts';

import { ORIGIN_QUERY_MAX_LENGTH } from 'src/constants';

/**
 * Calls /api/start, and gives its answer as it came: see parseStartResponse.
 * Rejects when the API cannot be reached, answers an error, or when `signal` cancels the request.
 */
export async function postStart(
  { allConversations, conversationId, language, origin, userId }: StartRequest,
  signal: AbortSignal,
): Promise<unknown> {
  const response = await fetch(new URL('/api/start', import.meta.env.VITE_API_URL), {
    body: JSON.stringify({
      allConversations,
      conversationId,
      language,
      origin: (origin ?? '').trim().slice(0, ORIGIN_QUERY_MAX_LENGTH),
      userId,
    } satisfies StartRequest),
    headers: { 'Content-Type': 'application/json' },
    method: 'POST',
    signal,
  });
  if (!response.ok) throw new Error(`/api/start answered ${String(response.status)}`);
  return response.json();
}
