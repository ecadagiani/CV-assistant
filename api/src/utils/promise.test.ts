/** The promise helpers: a delay, a map with a limit of concurrent calls, and a timeout. */
import { afterEach, describe, expect, it, vi } from 'vitest';

import { delay, mapAsync, TimeoutError, withTimeout } from './promise.ts';

afterEach(() => {
  vi.useRealTimers();
});

describe('delay', () => {
  it('resolves once the time has passed', async () => {
    vi.useFakeTimers();
    const onDone = vi.fn();
    void delay(1000).then(onDone);

    await vi.advanceTimersByTimeAsync(999);

    expect(onDone).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);

    expect(onDone).toHaveBeenCalledOnce();
  });
});

describe('mapAsync', () => {
  it('gives the results in the order of the items, whatever the order they finish in', async () => {
    const results = await mapAsync([30, 10, 20], async (ms, index) => {
      await delay(ms);
      return [index, ms];
    });

    expect(results).toStrictEqual([
      [0, 30],
      [1, 10],
      [2, 20],
    ]);
  });

  it('accepts a mapper that answers without a promise, and an empty list', async () => {
    expect(await mapAsync(new Set([1, 2]), (value) => value * 2)).toStrictEqual([2, 4]);
    expect(await mapAsync([], () => 1, { concurrency: 2 })).toStrictEqual([]);
  });

  it('runs every item at once without a concurrency', async () => {
    let running = 0;
    let maxRunning = 0;
    await mapAsync([1, 2, 3, 4], async () => {
      running += 1;
      maxRunning = Math.max(maxRunning, running);
      await delay(5);
      running -= 1;
    });

    expect(maxRunning).toBe(4);
  });

  it('never runs more items at once than the concurrency', async () => {
    let running = 0;
    let maxRunning = 0;
    const results = await mapAsync(
      [1, 2, 3, 4, 5],
      async (value) => {
        running += 1;
        maxRunning = Math.max(maxRunning, running);
        await delay(5);
        running -= 1;
        return value;
      },
      { concurrency: 2 },
    );

    expect(maxRunning).toBe(2);
    expect(results).toStrictEqual([1, 2, 3, 4, 5]);
  });

  it.each([0, Number.NaN])('runs every item at once for a concurrency of %s', async (concurrency) => {
    let running = 0;
    let maxRunning = 0;
    const results = await mapAsync(
      [1, 2, 3],
      async (value) => {
        running += 1;
        maxRunning = Math.max(maxRunning, running);
        await delay(5);
        running -= 1;
        return value;
      },
      { concurrency },
    );

    expect(maxRunning).toBe(3);
    expect(results).toStrictEqual([1, 2, 3]);
  });

  it('rejects with the first error, thrown or rejected, and starts no other item', async () => {
    // the first item is still running when the second one fails: the third never starts
    const mapper = vi.fn(async (value: number) => {
      await delay(value === 1 ? 20 : 1);
      if (value === 2) throw new Error('boom');
    });

    await expect(mapAsync([1, 2, 3, 4], mapper, { concurrency: 2 })).rejects.toThrow('boom');

    await delay(30);

    expect(mapper.mock.calls.map(([value]) => value)).toStrictEqual([1, 2]);
    await expect(
      mapAsync([1], () => {
        throw new Error('thrown');
      }),
    ).rejects.toThrow('thrown');
  });
});

describe('withTimeout', () => {
  it('settles like the promise when it is faster than the timeout', async () => {
    expect(await withTimeout(Promise.resolve(42), 1000)).toBe(42);
    await expect(withTimeout(Promise.reject(new Error('boom')), 1000)).rejects.toThrow('boom');
  });

  it('rejects with a TimeoutError when the promise is still pending after the delay', async () => {
    vi.useFakeTimers();
    const result = withTimeout(delay(2000), 1000).catch((error: unknown) => error);

    await vi.advanceTimersByTimeAsync(1000);

    expect(await result).toBeInstanceOf(TimeoutError);
  });

  it('leaves no timer behind once the promise has settled', async () => {
    vi.useFakeTimers();
    await withTimeout(Promise.resolve('done'), 1000);

    expect(vi.getTimerCount()).toBe(0);
  });

  it('does not report the late rejection of a promise that timed out', async () => {
    vi.useFakeTimers();
    const onUnhandled = vi.fn();
    process.once('unhandledRejection', onUnhandled);
    const late = delay(2000).then(() => {
      throw new Error('too late');
    });
    const result = withTimeout(late, 1000).catch((error: unknown) => error);

    await vi.advanceTimersByTimeAsync(3000);
    process.off('unhandledRejection', onUnhandled);

    expect(await result).toBeInstanceOf(TimeoutError);
    expect(onUnhandled).not.toHaveBeenCalled();
  });
});
