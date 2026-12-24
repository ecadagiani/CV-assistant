import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { rateLimiters } from './rateLimiters.ts';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('request', () => {
  it('should allow the requests of a key up to its limit', async () => {
    await rateLimiters.messagePerUser.request('user-1');
    await rateLimiters.messagePerUser.request('user-1');

    expect(await rateLimiters.messagePerUser.request('user-1')).toStrictEqual({ isAllowed: true });
  });

  it('should refuse the request that goes over the limit, and tell when to try again', async () => {
    await rateLimiters.messagePerUser.request('user-2');
    await rateLimiters.messagePerUser.request('user-2');
    await rateLimiters.messagePerUser.request('user-2');

    expect(await rateLimiters.messagePerUser.request('user-2')).toStrictEqual({
      isAllowed: false,
      isFirstRefusal: true,
      retryAfterMs: 5000,
    });
  });

  it('should tell the next refusals from the first one', async () => {
    await rateLimiters.contactPerUser.request('user-3');
    await rateLimiters.contactPerUser.request('user-3');

    expect(await rateLimiters.contactPerUser.request('user-3')).toMatchObject({
      isAllowed: false,
      isFirstRefusal: false,
    });
  });

  it('should count each key apart', async () => {
    await rateLimiters.contactPerUser.request('user-4');

    expect(await rateLimiters.contactPerUser.request('user-5')).toStrictEqual({ isAllowed: true });
  });
});

describe('giveBack', () => {
  it('should allow another request at once', async () => {
    await rateLimiters.replyPerUser.request('user-6');

    await rateLimiters.replyPerUser.giveBack('user-6');

    expect(await rateLimiters.replyPerUser.request('user-6')).toStrictEqual({ isAllowed: true });
  });
});

describe('the limits of the API', () => {
  it.each([
    { count: 10, limiter: rateLimiters.connectionPerIp, name: 'connections per IP', retryAfterMs: 1000 },
    { count: 1, limiter: rateLimiters.contactPerUser, name: 'contact per user', retryAfterMs: 30_000 },
    { count: 5, limiter: rateLimiters.email, name: 'emails', retryAfterMs: 1000 },
    { count: 3, limiter: rateLimiters.messagePerUser, name: 'messages per user', retryAfterMs: 5000 },
    { count: 1, limiter: rateLimiters.replyPerUser, name: 'reply per user', retryAfterMs: 6000 },
    { count: 3, limiter: rateLimiters.startPerIp, name: 'starts per IP', retryAfterMs: 5000 },
  ])('should refuse a request for $retryAfterMs ms after $count $name', async ({ count, limiter, retryAfterMs }) => {
    await limiter.memory.penalty('key', count);

    expect(await limiter.request('key')).toStrictEqual({ isAllowed: false, isFirstRefusal: true, retryAfterMs });
  });
});
