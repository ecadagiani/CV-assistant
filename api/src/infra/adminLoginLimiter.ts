import { RateLimiterMemory } from 'rate-limiter-flexible';

const FAILURES_ALLOWED = 5;
const BLOCK_SECONDS = 15 * 60;

/** Blocks an IP after 5 failed admin logins within 15 minutes, for 15 minutes. */
export class AdminLoginLimiter {
  #failures = AdminLoginLimiter.#noFailure();

  static #noFailure(): RateLimiterMemory {
    return new RateLimiterMemory({ duration: BLOCK_SECONDS, points: FAILURES_ALLOWED });
  }

  /** The seconds left before the IP can try again, or undefined when it can now. */
  async secondsBlocked(ip: string): Promise<number | undefined> {
    const state = await this.#failures.get(ip);
    // a block sets more points than the limit
    if (!state || state.consumedPoints <= FAILURES_ALLOWED) return undefined;
    return Math.max(1, Math.ceil(state.msBeforeNext / 1000));
  }

  async recordFailure(ip: string): Promise<void> {
    const { consumedPoints } = await this.#failures.penalty(ip);
    // the library alone would block only at the failure after the last one allowed
    if (consumedPoints >= FAILURES_ALLOWED) await this.#failures.block(ip, BLOCK_SECONDS);
  }

  async forgetFailures(ip: string): Promise<void> {
    await this.#failures.delete(ip);
  }

  /** Forgets every IP: the tests all log in from the same one. */
  reset(): void {
    this.#failures = AdminLoginLimiter.#noFailure();
  }
}
