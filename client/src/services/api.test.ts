import { describe, expect, it, vi } from 'vitest';

import apiJs from './api.js';

interface StartBody {
  allConversations: boolean;
  conversationId: null | string;
  language: string;
  origin: unknown;
  userId: null | string;
}

const api = apiJs as unknown as {
  post: (url: string, body: unknown, config: unknown) => Promise<unknown>;
  postStart: (body: StartBody, cancelToken?: unknown) => Promise<unknown>;
};

const BODY: StartBody = { allConversations: false, conversationId: 'c1', language: 'fr', origin: null, userId: 'u1' };

describe('api.postStart', () => {
  it('posts the start request with its cancel token', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({ data: {} });

    await api.postStart({ ...BODY, origin: 'linkedin' }, 'cancel-token');

    expect(post).toHaveBeenCalledWith(
      '/api/start',
      { allConversations: false, conversationId: 'c1', language: 'fr', origin: 'linkedin', userId: 'u1' },
      { cancelToken: 'cancel-token' },
    );
  });

  it('trims the origin and cuts it at 256 characters', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({ data: {} });

    await api.postStart({ ...BODY, origin: `  ${'a'.repeat(300)}  ` });

    expect(post.mock.calls[0]?.[1]).toMatchObject({ origin: 'a'.repeat(256) });
  });

  it('sends an empty origin when it is not a string', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({ data: {} });

    await api.postStart({ ...BODY, origin: null });

    expect(post.mock.calls[0]?.[1]).toMatchObject({ origin: '' });
  });
});
