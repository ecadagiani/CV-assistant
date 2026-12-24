import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { StartRequest } from '@cv-assistant/contract/payloads.ts';

import { ORIGIN_QUERY_MAX_LENGTH } from '../constants/index.ts';
import { postStart } from './api.ts';

const BODY: StartRequest = {
  allConversations: false,
  conversationId: 'c1',
  language: 'fr',
  origin: null,
  userId: 'u1',
};

const fetchApi = vi.fn<typeof fetch>();

/** The body of the last request, read back from its JSON. */
const sentBody = () => JSON.parse(fetchApi.mock.lastCall?.[1]?.body as string) as unknown;

beforeEach(() => {
  vi.stubEnv('VITE_API_URL', 'https://api.example.test/');
  vi.stubGlobal('fetch', fetchApi);
  fetchApi.mockReset().mockImplementation(() => Promise.resolve(Response.json({ userId: 'u1' })));
  return () => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  };
});

describe('postStart', () => {
  it('posts the start request as JSON, then gives the answer of the API', async () => {
    const { signal } = new AbortController();

    await expect(postStart({ ...BODY, origin: 'linkedin' }, signal)).resolves.toStrictEqual({ userId: 'u1' });

    expect(fetchApi).toHaveBeenCalledExactlyOnceWith(
      new URL('https://api.example.test/api/start'),
      expect.objectContaining({ headers: { 'Content-Type': 'application/json' }, method: 'POST', signal }),
    );
    expect(sentBody()).toStrictEqual({ ...BODY, origin: 'linkedin' });
  });

  it.each([403, 429, 500])('rejects when the API answers %i', async (status) => {
    fetchApi.mockResolvedValue(Response.json('Refused', { status }));

    await expect(postStart(BODY, new AbortController().signal)).rejects.toThrow(
      `/api/start answered ${String(status)}`,
    );
  });

  it.each([
    ['trims it, and cuts it at the length that the API takes', `  ${'a'.repeat(ORIGIN_QUERY_MAX_LENGTH + 50)}  `],
    ['is empty without one', null],
  ])('sends the origin of the visitor: %s', async (_case, origin) => {
    await postStart({ ...BODY, origin }, new AbortController().signal);

    expect(sentBody()).toMatchObject({ origin: origin ? 'a'.repeat(ORIGIN_QUERY_MAX_LENGTH) : '' });
  });
});
