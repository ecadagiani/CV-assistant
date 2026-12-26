import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { delay } from './delay';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('delay', () => {
  it.each([
    [0, 499],
    [1, 500],
  ])('should have resolved %i times after %i ms when the delay is 500 ms', async (expected, ms) => {
    const onDone = vi.fn();
    void delay(500).then(onDone);

    await vi.advanceTimersByTimeAsync(ms);

    expect(onDone).toHaveBeenCalledTimes(expected);
  });
});
