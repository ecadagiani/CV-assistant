import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { startPausableTimeout } from './pausableTimeout.ts';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('startPausableTimeout', () => {
  it('ends once the time has passed, without the time of each pause', () => {
    const onEnd = vi.fn();
    const timeout = startPausableTimeout(onEnd, 500);

    for (const spent of [200, 299]) {
      vi.advanceTimersByTime(spent);
      timeout.pause();
      vi.advanceTimersByTime(1000);
      timeout.resume();
    }
    expect(onEnd).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(onEnd).toHaveBeenCalledOnce();
  });
});
