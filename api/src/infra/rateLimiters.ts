/** The limits against abuse, counted in the memory of the API: a restart forgets them. */
import { RateLimiterMemory, RateLimiterRes } from 'rate-limiter-flexible';

import { AdminLoginLimiter } from './adminLoginLimiter.ts';

export type Permission =
  | {
      isAllowed: false;
      /** True only for the request that goes over the limit, not for those that follow during the block. */
      isFirstRefusal: boolean;
      retryAfterMs: number;
    }
  | { isAllowed: true };

type Limit = {
  /** How long a key over the limit is refused. By default, until the end of the period. */
  blockSeconds?: number;
  /** How many requests a key may make in a period. */
  count: number;
  periodSeconds: number;
};

/** Counts the requests of each key, such as an IP or the id of a user. */
class RateLimiter {
  /** The counts, which the tests read and reset. */
  readonly memory: RateLimiterMemory;

  constructor({ blockSeconds = 0, count, periodSeconds }: Limit) {
    this.memory = new RateLimiterMemory({ blockDuration: blockSeconds, duration: periodSeconds, points: count });
  }

  /** Counts one request of the key, and tells whether it is within the limit. */
  async request(key: string): Promise<Permission> {
    try {
      await this.memory.consume(key);
      return { isAllowed: true };
    } catch (refusal) {
      if (!(refusal instanceof RateLimiterRes)) throw refusal;
      return {
        isAllowed: false,
        isFirstRefusal: refusal.consumedPoints === this.memory.points + 1,
        retryAfterMs: refusal.msBeforeNext,
      };
    }
  }

  /** Forgets the requests of a key: its next one is allowed. */
  async forget(key: string): Promise<void> {
    await this.memory.delete(key);
  }
}

export const rateLimiters = {
  adminLoginPerIp: new AdminLoginLimiter(),
  connectionPerIp: new RateLimiter({ count: 10, periodSeconds: 1 }),
  contactPerUser: new RateLimiter({ count: 1, periodSeconds: 30 }),
  /** All the visitors share one key. */
  email: new RateLimiter({ count: 5, periodSeconds: 1 }),
  messagePerUser: new RateLimiter({ blockSeconds: 5, count: 3, periodSeconds: 4 }),
  /**
   * One answer at a time: a message is forgotten when its answer starts, or after 6 seconds. The LLM may take longer to
   * start (LLM_TIMEOUT), but after 8 seconds without a sign of the server, the page lets the visitor write again
   * (SERVER_SILENCE_DELAY of the client): a lock still held then would drop their message without a word.
   */
  replyPerUser: new RateLimiter({ count: 1, periodSeconds: 6 }),
  startPerIp: new RateLimiter({ blockSeconds: 5, count: 3, periodSeconds: 1 }),
};
