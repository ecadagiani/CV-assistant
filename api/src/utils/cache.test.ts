import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { cacheRead } from './cache.ts';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('cacheRead', () => {
  it('should read once when it is asked twice in a row', async () => {
    const read = vi.fn(() => Promise.resolve('a value'));
    const cache = cacheRead(read, 1000);

    const values = [await cache.get(), await cache.get()];

    expect(values).toStrictEqual(['a value', 'a value']);
    expect(read).toHaveBeenCalledOnce();
  });

  it.each([
    ['keep the value', 999, 1],
    ['read again', 1000, 2],
  ])('should %s after %s ms', async (_case, ms, readCount) => {
    const read = vi.fn(() => Promise.resolve('a value'));
    const cache = cacheRead(read, 1000);
    await cache.get();

    vi.advanceTimersByTime(ms);
    await cache.get();

    expect(read).toHaveBeenCalledTimes(readCount);
  });

  it('should read again once it is cleared', async () => {
    const read = vi.fn<() => Promise<string>>().mockResolvedValueOnce('before').mockResolvedValueOnce('after');
    const cache = cacheRead(read, 1000);
    await cache.get();

    cache.clear();

    expect(await cache.get()).toBe('after');
  });

  it('should not keep a read that started before it was cleared', async () => {
    const read = vi.fn<() => Promise<string>>().mockResolvedValueOnce('before').mockResolvedValueOnce('after');
    const cache = cacheRead(read, 1000);
    const firstRead = cache.get();
    cache.clear();
    await firstRead;

    expect(await cache.get()).toBe('after');
  });

  it('should read again after a read that failed', async () => {
    const read = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('database down'))
      .mockResolvedValueOnce('a value');
    const cache = cacheRead(read, 1000);
    await expect(cache.get()).rejects.toThrow('database down');

    expect(await cache.get()).toBe('a value');
  });
});
