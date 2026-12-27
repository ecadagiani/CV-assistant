import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { postStart } from './api';

const REQUEST = {
  allConversations: false,
  conversationId: 'conversation-1',
  language: 'fr',
  origin: 'linkedin',
  userSecret: 'secret-1',
};

beforeEach(() => {
  vi.stubEnv('VITE_API_URL', 'https://api.example.test/');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('postStart', () => {
  it('should post the request as JSON', async () => {
    const fetchApi = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({}));
    const { signal } = new AbortController();

    await postStart(REQUEST, signal);

    expect(fetchApi).toHaveBeenCalledExactlyOnceWith(new URL('https://api.example.test/api/start'), {
      body: '{"allConversations":false,"conversationId":"conversation-1","language":"fr","origin":"linkedin","userSecret":"secret-1"}',
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
      signal,
    });
  });

  it('should give the answer of the API as it is', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ userSecret: 'secret-1' }));

    const answer = await postStart(REQUEST, new AbortController().signal);

    expect(answer).toStrictEqual({ userSecret: 'secret-1' });
  });

  it.each([
    [403, '/api/start answered 403'],
    [429, '/api/start answered 429'],
    [500, '/api/start answered 500'],
  ])('should reject when the API answers %i', async (status, message) => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json('Refused', { status }));

    await expect(postStart(REQUEST, new AbortController().signal)).rejects.toThrow(message);
  });
});
