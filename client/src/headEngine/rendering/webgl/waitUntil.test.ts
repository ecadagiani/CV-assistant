import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { waitUntil } from './waitUntil';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

it('should ask again every 10 ms when the graphics card is not done', async () => {
  const isDone = vi
    .fn(() => true)
    .mockReturnValueOnce(false)
    .mockReturnValueOnce(false);

  void waitUntil(isDone);
  await vi.advanceTimersByTimeAsync(20);

  expect(isDone).toHaveBeenCalledTimes(3);
});
