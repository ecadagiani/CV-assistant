/** Keeps the result of a read for a while. `clear` is to call after each write: the next `get` reads again. */
export function cacheRead<Result>(read: () => Promise<Result>, durationMs: number) {
  let cached: { expiresAt: number; result: Promise<Result> } | undefined;

  function clear(): void {
    cached = undefined;
  }

  function get(): Promise<Result> {
    if (cached && Date.now() < cached.expiresAt) return cached.result;

    // the read itself, not its result: one that started before clear() never comes back into the cache
    const started = { expiresAt: Date.now() + durationMs, result: read() };
    cached = started;
    // a read that fails is not kept
    started.result.catch(() => {
      if (cached === started) clear();
    });
    return started.result;
  }

  return { clear, get };
}
