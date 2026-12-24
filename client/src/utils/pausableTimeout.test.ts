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

    for (const [spent, left] of [
      [200, 300],
      [299, 1],
    ] as const) {
      vi.advanceTimersByTime(spent);
      expect(timeout.timeLeft()).toBe(left);
      timeout.pause();
      vi.advanceTimersByTime(1000);
      expect(timeout.timeLeft()).toBe(left);
      timeout.resume();
    }
    expect(onEnd).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(onEnd).toHaveBeenCalledOnce();
  });
});
