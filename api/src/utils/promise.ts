/** The error of `withTimeout` when the time is up. */
export class TimeoutError extends Error {
  override name = 'TimeoutError';
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Maps the items through an async function, and gives the results in the order of the items. No call starts after the
 * first error.
 */
export async function mapAsync<Item, Result>(
  items: Iterable<Item>,
  mapper: (item: Item) => Promise<Result> | Result,
  { concurrency = Infinity }: { concurrency?: number } = {},
): Promise<Result[]> {
  const list = [...items];
  const results: Result[] = [];
  const remaining = list.entries();
  let hasFailed = false;

  // the runners share one iterator: each takes the next item as soon as it is free
  async function runNextItems(): Promise<void> {
    for (const [index, item] of remaining) {
      if (hasFailed) return;
      try {
        results[index] = await mapper(item);
      } catch (error) {
        hasFailed = true;
        throw error;
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, list.length) }, runNextItems));
  return results;
}

/**
 * Settles like the promise, or rejects after `ms` milliseconds. The work behind the promise goes on: only its result is
 * dropped.
 *
 * @throws {TimeoutError} When the time is up.
 */
export async function withTimeout<Value>(promise: Promise<Value>, ms: number): Promise<Value> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new TimeoutError(`Timed out after ${String(ms)} ms`));
    }, ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
