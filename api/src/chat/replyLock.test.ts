import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { takeReplyLock } from './replyLock.ts';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('takeReplyLock', () => {
  it('should refuse a second answer to the same user', () => {
    takeReplyLock('user-1');

    expect(takeReplyLock('user-1')).toBeUndefined();
  });

  it('should lock each user apart', () => {
    takeReplyLock('user-2');

    expect(takeReplyLock('user-3')).toBeDefined();
  });

  it('should accept the next answer once released, even after a refusal', () => {
    const release = takeReplyLock('user-4');
    takeReplyLock('user-4');

    release?.();

    expect(takeReplyLock('user-4')).toBeDefined();
  });

  it('should expire after 6 seconds, whatever was refused since', () => {
    takeReplyLock('user-5');
    vi.advanceTimersByTime(5000);
    takeReplyLock('user-5');
    vi.advanceTimersByTime(1000);

    expect(takeReplyLock('user-5')).toBeDefined();
  });

  it('should leave the lock to a later answer when the first one ends after its own expired', () => {
    const releaseFirst = takeReplyLock('user-6');
    vi.advanceTimersByTime(7000);
    takeReplyLock('user-6');

    releaseFirst?.();

    expect(takeReplyLock('user-6')).toBeUndefined();
  });
});
