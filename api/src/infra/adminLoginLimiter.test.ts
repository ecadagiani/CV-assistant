import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AdminLoginLimiter } from './adminLoginLimiter.ts';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('AdminLoginLimiter', () => {
  it('should let an IP try again after 4 failures', async () => {
    const limiter = new AdminLoginLimiter();
    await limiter.recordFailure('10.0.0.1');
    await limiter.recordFailure('10.0.0.1');
    await limiter.recordFailure('10.0.0.1');
    await limiter.recordFailure('10.0.0.1');

    expect(await limiter.secondsBlocked('10.0.0.1')).toBeUndefined();
  });

  it('should block an IP for 15 minutes at its 5th failure', async () => {
    const limiter = new AdminLoginLimiter();
    await limiter.recordFailure('10.0.0.1');
    await limiter.recordFailure('10.0.0.1');
    await limiter.recordFailure('10.0.0.1');
    await limiter.recordFailure('10.0.0.1');
    await limiter.recordFailure('10.0.0.1');

    expect(await limiter.secondsBlocked('10.0.0.1')).toBe(900);
  });

  it('should let the other IPs log in when one is blocked', async () => {
    const limiter = new AdminLoginLimiter();
    await limiter.recordFailure('10.0.0.1');
    await limiter.recordFailure('10.0.0.1');
    await limiter.recordFailure('10.0.0.1');
    await limiter.recordFailure('10.0.0.1');
    await limiter.recordFailure('10.0.0.1');

    expect(await limiter.secondsBlocked('10.0.0.2')).toBeUndefined();
  });

  it('should count from zero again when the failures of an IP are forgotten', async () => {
    const limiter = new AdminLoginLimiter();
    await limiter.recordFailure('10.0.0.1');
    await limiter.recordFailure('10.0.0.1');
    await limiter.recordFailure('10.0.0.1');
    await limiter.recordFailure('10.0.0.1');

    await limiter.forgetFailures('10.0.0.1');
    await limiter.recordFailure('10.0.0.1');

    expect(await limiter.secondsBlocked('10.0.0.1')).toBeUndefined();
  });

  it('should unblock every IP when it is reset', async () => {
    const limiter = new AdminLoginLimiter();
    await limiter.recordFailure('10.0.0.1');
    await limiter.recordFailure('10.0.0.1');
    await limiter.recordFailure('10.0.0.1');
    await limiter.recordFailure('10.0.0.1');
    await limiter.recordFailure('10.0.0.1');

    limiter.reset();

    expect(await limiter.secondsBlocked('10.0.0.1')).toBeUndefined();
  });
});
