import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { delay, mapAsync, TimeoutError, withTimeout } from './promise.ts';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('delay', () => {
  it('should not resolve before the end of the delay', async () => {
    const onDone = vi.fn();
    void delay(1000).then(onDone);

    await vi.advanceTimersByTimeAsync(999);

    expect(onDone).not.toHaveBeenCalled();
  });

  it('should resolve at the end of the delay', async () => {
    const onDone = vi.fn();
    void delay(1000).then(onDone);

    await vi.advanceTimersByTimeAsync(1000);

    expect(onDone).toHaveBeenCalledOnce();
  });
});

describe('mapAsync', () => {
  it('should give the results in the order of the items when the first one is the slowest', async () => {
    const results = mapAsync([300, 100, 200], async (ms) => {
      await delay(ms);
      return `after ${String(ms)} ms`;
    });

    await vi.advanceTimersByTimeAsync(300);

    expect(await results).toStrictEqual(['after 300 ms', 'after 100 ms', 'after 200 ms']);
  });

  it('should give an empty list when there is no item', async () => {
    const results = await mapAsync([], () => 'unused', { concurrency: 2 });

    expect(results).toStrictEqual([]);
  });

  it('should start every item at once when there is no concurrency', () => {
    const mapper = vi.fn(() => delay(100));

    void mapAsync([1, 2, 3, 4], mapper);

    expect(mapper).toHaveBeenCalledTimes(4);
  });

  it('should start no more items than the concurrency', () => {
    const mapper = vi.fn(() => delay(100));

    void mapAsync([1, 2, 3, 4], mapper, { concurrency: 2 });

    expect(mapper).toHaveBeenCalledTimes(2);
  });

  it('should start the next item when one is done', async () => {
    const mapper = vi.fn((ms: number) => delay(ms));
    void mapAsync([100, 500, 500, 500], mapper, { concurrency: 2 });

    await vi.advanceTimersByTimeAsync(100);

    expect(mapper).toHaveBeenCalledTimes(3);
  });

  it('should reject with the error of the mapper', async () => {
    const mapper = vi.fn<() => Promise<void>>().mockRejectedValue(new Error('boom'));

    await expect(mapAsync([1, 2], mapper)).rejects.toThrow('boom');
  });

  it('should start no other item after an error', async () => {
    const mapper = vi
      .fn<() => Promise<void>>()
      .mockReturnValueOnce(delay(100))
      .mockRejectedValueOnce(new Error('boom'));
    await mapAsync([1, 2, 3], mapper, { concurrency: 2 }).catch(() => undefined);

    await vi.advanceTimersByTimeAsync(100);

    expect(mapper).toHaveBeenCalledTimes(2);
  });
});

describe('withTimeout', () => {
  it('should resolve like the promise when it is in time', async () => {
    expect(await withTimeout(Promise.resolve('answer'), 1000)).toBe('answer');
  });

  it('should reject like the promise when it is in time', async () => {
    await expect(withTimeout(Promise.reject(new Error('boom')), 1000)).rejects.toThrow('boom');
  });

  it('should reject with a TimeoutError when the time is up', async () => {
    const error = withTimeout(delay(2000), 1000).catch((reason: unknown) => reason);

    await vi.advanceTimersByTimeAsync(1000);

    expect(await error).toStrictEqual(new TimeoutError('Timed out after 1000 ms'));
  });

  // the API exits on an unhandled rejection
  it('should ignore the error of the promise when it comes after the time is up', async () => {
    const onUnhandledRejection = vi.fn();
    process.once('unhandledRejection', onUnhandledRejection);
    const lateFailure = delay(2000).then(() => Promise.reject(new Error('too late')));
    withTimeout(lateFailure, 1000).catch(() => undefined);

    await vi.advanceTimersByTimeAsync(2000);

    expect(onUnhandledRejection).not.toHaveBeenCalled();
  });

  it('should leave no timer behind when the promise is in time', async () => {
    await withTimeout(Promise.resolve('answer'), 1000);

    expect(vi.getTimerCount()).toBe(0);
  });
});
