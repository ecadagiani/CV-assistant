import { afterEach, describe, expect, it, vi } from 'vitest';

import { delay } from './delay.ts';

afterEach(() => {
  vi.useRealTimers();
});

describe('delay', () => {
  it('resolves once the time has passed', async () => {
    vi.useFakeTimers();
    const onDone = vi.fn();
    void delay(500).then(onDone);

    await vi.advanceTimersByTimeAsync(499);

    expect(onDone).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);

    expect(onDone).toHaveBeenCalledOnce();
  });
});
