/** BPromisify gives a native promise the Bluebird helpers. */
import { describe, expect, it } from 'vitest';

import { BPromisify } from './promise.js';

describe('BPromisify', () => {
  it('wraps a native promise in a Bluebird promise that settles the same way', async () => {
    const resolved: unknown = BPromisify(Promise.resolve(42));

    // the Bluebird helpers the callers chain, such as delay and timeout
    expect(resolved).toHaveProperty('delay', expect.any(Function));
    expect(resolved).toHaveProperty('timeout', expect.any(Function));
    expect(await (resolved as Promise<number>)).toBe(42);
    await expect(BPromisify(Promise.reject(new Error('boom')))).rejects.toThrow('boom');
  });
});
