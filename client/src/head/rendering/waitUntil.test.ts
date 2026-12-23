import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { waitUntil } from './waitUntil.ts';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

it('asks again until the graphics card is done, and lets the page work in between', async () => {
  const isDone = vi.fn<() => boolean>().mockReturnValueOnce(false).mockReturnValueOnce(false).mockReturnValue(true);
  const waiting = waitUntil(isDone);

  expect(isDone).toHaveBeenCalledOnce();

  await vi.runAllTimersAsync();
  await waiting;

  expect(isDone).toHaveBeenCalledTimes(3);
});
