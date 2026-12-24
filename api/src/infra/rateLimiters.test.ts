/**
 * The in-memory rate limiters, shared by the socket, the start route, the contact form and the admin logins.
 * A rejected consume rejects with a RateLimiterRes (not an Error): the callers tell the two apart.
 * Each test uses its own key, since the limiters live for the whole file.
 */
import { RateLimiterRes } from 'rate-limiter-flexible';
import { describe, expect, it } from 'vitest';

import { rateLimiters } from './rateLimiters.ts';

// the limits set in src/infra/rateLimiters.ts
const START_BLOCK_MS = 5000;
const CONTACT_WINDOW_MS = 30_000;
const ADMIN_LOGIN_BLOCK_SECONDS = 15 * 60;
// a consume takes far less than this: msBeforeNext is still close to the full duration
const ELAPSED_MARGIN_MS = 1000;

const user = (id: string) => ({ _id: { toString: () => id } });

async function consumeTimes(consume: () => Promise<unknown>, times: number): Promise<void> {
  for (let i = 0; i < times; i++) await consume();
}

describe('rateLimiters', () => {
  it('allows 10 socket connections per second per IP', async () => {
    const socket = { handshake: { address: '10.1.0.1' } };
    await consumeTimes(() => rateLimiters.socketConnectionPerIp.consume(socket), 10);

    await expect(rateLimiters.socketConnectionPerIp.consume(socket)).rejects.toBeInstanceOf(RateLimiterRes);
    await expect(
      rateLimiters.socketConnectionPerIp.consume({ handshake: { address: '10.1.0.2' } }),
    ).resolves.toBeInstanceOf(RateLimiterRes);
  });

  it('allows 3 starts per second per IP, then blocks the IP for 5 seconds', async () => {
    const request = { ip: '10.1.0.3' };
    await consumeTimes(() => rateLimiters.startPerIp.consume(request), 3);

    const rejection: unknown = await rateLimiters.startPerIp.consume(request).catch((error: unknown) => error);
    expect(rejection).toBeInstanceOf(RateLimiterRes);
    expect((rejection as RateLimiterRes).msBeforeNext).toBeGreaterThan(START_BLOCK_MS - ELAPSED_MARGIN_MS);
  });

  it('allows 3 replies per 4 seconds per user, and flags the first rejection only', async () => {
    const visitor = user('reply-user');
    await consumeTimes(() => rateLimiters.replyPerUser.consume(visitor), 3);

    await expect(rateLimiters.replyPerUser.consume(visitor)).rejects.toMatchObject({ isFirstBlock: true });
    await expect(rateLimiters.replyPerUser.consume(visitor)).rejects.toMatchObject({ isFirstBlock: false });
  });

  it('allows one reply at a time per user until the reply rewards the point', async () => {
    const visitor = user('one-at-a-time-user');
    await rateLimiters.oneReplyAtTimePerUser.consume(visitor);

    await expect(rateLimiters.oneReplyAtTimePerUser.consume(visitor)).rejects.toBeInstanceOf(RateLimiterRes);
  });

  it('allows the next reply once the previous one gave its point back', async () => {
    const visitor = user('rewarded-user');
    await rateLimiters.oneReplyAtTimePerUser.consume(visitor);
    await rateLimiters.oneReplyAtTimePerUser.reward(visitor);

    await expect(rateLimiters.oneReplyAtTimePerUser.consume(visitor)).resolves.toBeInstanceOf(RateLimiterRes);
  });

  it('allows one simple contact per 30 seconds per user, unless rewarded', async () => {
    const visitor = user('contact-user');
    await rateLimiters.simpleContactPerUser.consume(visitor);

    const rejection: unknown = await rateLimiters.simpleContactPerUser
      .consume(visitor)
      .catch((error: unknown) => error);
    expect((rejection as RateLimiterRes).msBeforeNext).toBeGreaterThan(CONTACT_WINDOW_MS - ELAPSED_MARGIN_MS);

    // the rejected consume counted too: two points to give back
    await rateLimiters.simpleContactPerUser.reward(visitor);
    await rateLimiters.simpleContactPerUser.reward(visitor);
    await expect(rateLimiters.simpleContactPerUser.consume(visitor)).resolves.toBeInstanceOf(RateLimiterRes);
  });

  it('allows 5 emails per second for the whole API', async () => {
    await consumeTimes(() => rateLimiters.sendEmail.consume(), 5);

    await expect(rateLimiters.sendEmail.consume()).rejects.toBeInstanceOf(RateLimiterRes);
  });
});

describe('rateLimiters.adminLoginPerIp', () => {
  const { adminLoginPerIp } = rateLimiters;

  it('blocks an IP for 15 minutes at its 5th failure, and no other IP', async () => {
    await consumeTimes(() => adminLoginPerIp.fail('10.2.0.1'), 4);
    await expect(adminLoginPerIp.isBlocked('10.2.0.1')).resolves.toBeUndefined();

    await adminLoginPerIp.fail('10.2.0.1');

    expect(await adminLoginPerIp.isBlocked('10.2.0.1')).toBeGreaterThan(ADMIN_LOGIN_BLOCK_SECONDS - 2);
    await expect(adminLoginPerIp.isBlocked('10.2.0.2')).resolves.toBeUndefined();
  });

  it('forgets the failures of an IP after a success', async () => {
    await consumeTimes(() => adminLoginPerIp.fail('10.2.0.3'), 4);
    await adminLoginPerIp.succeed('10.2.0.3');
    await consumeTimes(() => adminLoginPerIp.fail('10.2.0.3'), 4);

    await expect(adminLoginPerIp.isBlocked('10.2.0.3')).resolves.toBeUndefined();
  });

  it('forgets every IP on reset', async () => {
    await consumeTimes(() => adminLoginPerIp.fail('10.2.0.4'), 5);

    adminLoginPerIp.reset();

    await expect(adminLoginPerIp.isBlocked('10.2.0.4')).resolves.toBeUndefined();
  });
});
