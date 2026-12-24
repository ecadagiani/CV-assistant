import EventEmitter from 'node:events';
import { createClient } from 'redis';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { logError } from '../../utils/logger.ts';
import { getReconnectDelay } from './client.ts';

vi.mock('redis', () => ({ createClient: vi.fn(() => ({ connect: vi.fn(), on: vi.fn() })) }));

describe('getRedisClient', () => {
  // the module keeps its client
  beforeEach(() => {
    vi.resetModules();
  });

  it('should share one client when several modules ask for it', async () => {
    const { getRedisClient } = await import('./client.ts');

    await Promise.all([getRedisClient(), getRedisClient()]);

    expect(createClient).toHaveBeenCalledOnce();
  });

  it('should speak RESP 2, whose search replies the code reads', async () => {
    const { getRedisClient } = await import('./client.ts');

    await getRedisClient();

    expect(createClient).toHaveBeenCalledWith(expect.objectContaining({ RESP: 2 }));
  });

  // Node.js throws an 'error' event that nobody listens to, which would stop the API
  it('should survive an error of the connection when Redis goes down', async () => {
    const client = Object.assign(new EventEmitter(), { connect: vi.fn() });
    vi.mocked(createClient).mockReturnValue(client as never);
    const { getRedisClient } = await import('./client.ts');

    await getRedisClient();

    expect(() => client.emit('error', new Error('Connection lost'))).not.toThrow();
  });
});

describe('getReconnectDelay', () => {
  it.each([
    { attempts: 0, delay: 0 },
    { attempts: 1, delay: 500 },
    { attempts: 19, delay: 9500 },
    { attempts: 20, delay: 10_000 },
    { attempts: 1000, delay: 10_000 },
  ])('should wait $delay ms when $attempts attempts have failed', ({ attempts, delay }) => {
    expect(getReconnectDelay(attempts)).toBe(delay);
  });

  it('should log the outage when the delay reaches its maximum', () => {
    getReconnectDelay(20);

    expect(logError).toHaveBeenCalledWith(
      { withStdOut: true },
      'Redis still unreachable after 20 attempts, now retrying every 10 s',
    );
  });

  it.each([19, 21])('should log nothing more when %i attempts have failed', (attempts) => {
    getReconnectDelay(attempts);

    expect(logError).not.toHaveBeenCalled();
  });
});
