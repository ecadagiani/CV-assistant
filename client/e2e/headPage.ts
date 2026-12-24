/** The head as the browser tests see it: what it tells of itself, and the frames that it asks for. */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

/** The head once it has drawn an image. */
export const head = (page: Page) => page.locator('[data-activity]');

/**
 * How long a test waits for the head: it comes, it says a sentence, and the processor of a computer without a graphics card
 * draws its first image in seconds. A spec of the head gives its tests more time than that.
 */
export const HEAD_WAIT = { timeout: 30_000 };
export const HEAD_TEST_TIMEOUT = { timeout: 90_000 };

/** Waits for the head to do this. */
export const expectActivity = (page: Page, activity: string) =>
  expect(head(page)).toHaveAttribute('data-activity', activity, HEAD_WAIT);

/** Leaves the test where the browser has no WebGL2: only Chromium brings its own on every computer. */
export async function needWebgl2(page: Page, browserName: string): Promise<void> {
  const isPossible = await page.evaluate(() => document.createElement('canvas').getContext('webgl2') !== null);
  if (browserName === 'chromium') expect(isPossible).toBe(true);
  test.skip(!isPossible, 'no WebGL2 in this browser');
}

/**
 * Makes every frame last a thirtieth of a second for the clock of the head, whatever it takes: the head would give up its
 * movements on a computer without a graphics card, which draws it slowly. Counts the frames too.
 */
export const setEvenFrames = (page: Page) =>
  page.addInitScript(() => {
    const request = window.requestAnimationFrame.bind(window);
    let count = 0;
    window.requestAnimationFrame = (callback) =>
      request(() => {
        count += 1;
        document.documentElement.dataset['frames'] = String(count);
        callback((count * 1000) / 30);
      });
  });

/** How many frames the page asks for in this time, in milliseconds. */
export async function countFrames(page: Page, duration: number): Promise<number> {
  const count = () => page.evaluate(() => Number(document.documentElement.dataset['frames']));
  const before = await count();
  await page.waitForTimeout(duration);
  return (await count()) - before;
}

/** The errors of the page, as they come. */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', ({ message }) => errors.push(message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

/** The page as a background tab, or in front again. */
export const setHidden = (page: Page, isHidden: boolean) =>
  page.evaluate((hidden) => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
    document.dispatchEvent(new Event('visibilitychange'));
  }, isHidden);
