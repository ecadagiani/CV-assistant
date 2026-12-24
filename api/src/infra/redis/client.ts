import { createClient } from 'redis';

import { REDIS_HOST, REDIS_PASSWORD, REDIS_PORT } from '../../config.ts';
import { logError, logInfo } from '../../utils/logger.ts';

let connection: ReturnType<typeof connect> | undefined;

/** The one Redis client of the API, which connects at the first call. */
export function getRedisClient(): ReturnType<typeof connect> {
  connection ??= connect();
  return connection;
}

async function connect() {
  const client = createClient({
    password: REDIS_PASSWORD ?? '',
    // the replies of the search commands have another shape in RESP 3
    RESP: 2,
    socket: { reconnectStrategy: getReconnectDelay },
    url: `redis://${REDIS_HOST ?? ''}:${REDIS_PORT ?? ''}`,
  });
  client.on('connect', () => {
    logInfo({ withStdOut: true }, 'Connected to Redis');
  });
  client.on('error', (error: unknown) => {
    logError({ withStdOut: true }, 'Redis error:', error);
  });
  await client.connect();
  return client;
}

/** In ms: 500 more at each attempt, up to 10 s. It never gives up, which would close the client for good. */
export function getReconnectDelay(attempts: number): number {
  if (attempts === 20) {
    logError({ withStdOut: true }, 'Redis still unreachable after 20 attempts, now retrying every 10 s');
  }
  return Math.min(attempts * 500, 10_000);
}
