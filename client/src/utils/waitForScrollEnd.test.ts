import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import waitForScrollEnd from './waitForScrollEnd.ts';

beforeEach(() => {
  vi.useFakeTimers();
  // one animation frame every 16 ms, driven by the fake timers
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => setTimeout(callback, 16));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** Tells whether the promise has settled, after the pending microtasks. */
async function isSettled(promise: Promise<void>): Promise<boolean> {
  let settled = false;
  void promise.then(() => {
    settled = true;
  });
  await vi.advanceTimersByTimeAsync(0);
  return settled;
}

describe('waitForScrollEnd', () => {
  it('resolves at the next frame when the scroll does not move', async () => {
    const element = document.createElement('div');
    const promise = waitForScrollEnd(element);

    await vi.advanceTimersByTimeAsync(16);

    expect(await isSettled(promise)).toBe(true);
  });

  it('waits while the scroll moves', async () => {
    const element = document.createElement('div');
    const promise = waitForScrollEnd(element, 100);

    element.scrollTop = 10;
    await vi.advanceTimersByTimeAsync(16); // first frame: the scroll moved, check again in 100 ms
    expect(await isSettled(promise)).toBe(false);

    element.scrollTop = 20;
    await vi.advanceTimersByTimeAsync(100 + 16); // second frame: it moved again
    expect(await isSettled(promise)).toBe(false);

    await vi.advanceTimersByTimeAsync(100 + 16); // third frame: it stopped
    expect(await isSettled(promise)).toBe(true);
  });
});
