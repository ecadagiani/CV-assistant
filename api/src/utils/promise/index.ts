/** The error of `withTimeout` when the promise is still pending after the delay. */
export class TimeoutError extends Error {
  override name = 'TimeoutError';
}

/** Resolves after `ms` milliseconds. */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Maps `items` through `mapper` and resolves with the results, in the order of the items.
 *
 * @param options - `concurrency` is the number of `mapper` calls that may run at once: all of them by default, and
 *   for a value under 1.
 * @throws The first error of `mapper`, thrown or rejected. No other call starts after it.
 */
export async function mapAsync<Item, Result>(
  items: Iterable<Item>,
  mapper: (item: Item, index: number) => Promise<Result> | Result,
  { concurrency = Infinity }: { concurrency?: number } = {},
): Promise<Result[]> {
  const list = [...items];
  const results: Result[] = [];
  let nextIndex = 0;
  let hasFailed = false;

  async function runNextItems(): Promise<void> {
    while (!hasFailed && nextIndex < list.length) {
      const index = nextIndex;
      nextIndex += 1;
      try {
        results[index] = await mapper(list[index] as Item, index);
      } catch (error) {
        hasFailed = true;
        throw error;
      }
    }
  }

  const loops = concurrency >= 1 ? Math.min(concurrency, list.length) : list.length;
  await Promise.all(Array.from({ length: loops }, runNextItems));
  return results;
}

/**
 * Settles like `promise`, unless it is still pending after `ms` milliseconds. The work behind `promise` is not
 * cancelled: only its result is dropped.
 *
 * @throws {TimeoutError} When `promise` is still pending after `ms` milliseconds.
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
