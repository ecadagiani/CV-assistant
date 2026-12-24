import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { startPausableTimeout } from './pausableTimeout';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('startPausableTimeout', () => {
  it.each([
    [0, 499],
    [1, 500],
  ])('should have ended %i times after %i ms when it lasts 500 ms', (expected, ms) => {
    const onEnd = vi.fn();
    startPausableTimeout(onEnd, 500);

    vi.advanceTimersByTime(ms);

    expect(onEnd).toHaveBeenCalledTimes(expected);
  });

  it('should tell the time left', () => {
    const timeout = startPausableTimeout(vi.fn(), 500);

    vi.advanceTimersByTime(200);

    expect(timeout.timeLeft()).toBe(300);
  });

  it('should not spend its time in pause', () => {
    const timeout = startPausableTimeout(vi.fn(), 500);
    vi.advanceTimersByTime(200);

    timeout.pause();
    vi.advanceTimersByTime(1000);

    expect(timeout.timeLeft()).toBe(300);
  });

  it.each([
    [0, 299],
    [1, 300],
  ])('should have ended %i times %i ms after a pause that left 300 ms', (expected, ms) => {
    const onEnd = vi.fn();
    const timeout = startPausableTimeout(onEnd, 500);
    vi.advanceTimersByTime(200);
    timeout.pause();
    vi.advanceTimersByTime(1000);

    timeout.resume();
    vi.advanceTimersByTime(ms);

    expect(onEnd).toHaveBeenCalledTimes(expected);
  });
});
