/** In milliseconds. */
const PAUSE = 10;

/** Lets the page work until the graphics card is done. */
export async function waitUntil(isDone: () => boolean): Promise<void> {
  while (!isDone()) {
    await new Promise((resolve) => {
      setTimeout(resolve, PAUSE);
    });
  }
}
