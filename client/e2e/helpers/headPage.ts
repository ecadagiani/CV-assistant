/** The head, as its tests watch it: what it says it is doing, the frames it asks for, and its errors. */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { HeadActivity } from '../../src/headEngine/types.ts';

/** The head, once it has drawn an image. */
export const head = (page: Page) => page.locator('[data-activity]');

/** A small page: without a graphics card, the processor draws each image of the head, and a large one takes long. */
export const SMALL_PAGE = [620, 340] as const;
/** How long the head can take to load and say a sentence on such a computer. */
export const HEAD_WAIT = { timeout: 30_000 };
/** How long a whole test of the head can take, for `test.describe.configure`. */
export const HEAD_TEST_TIMEOUT = { timeout: 90_000 };
/** For `storageState`: a visitor who lets the head move. playwright.config.ts gives every other test a frozen one. */
export const NOT_FROZEN = { cookies: [], origins: [] };

export const expectActivity = (page: Page, activity: HeadActivity) =>
  expect(head(page)).toHaveAttribute('data-activity', activity, HEAD_WAIT);

/** Gives the head the time to fade in, or its room the time to change color. */
export const waitForFade = (page: Page) => page.waitForTimeout(700);

/** Skips the test in a browser that has no WebGL2 on this computer. Chromium always has it. */
export async function needWebgl2(page: Page, browserName: string): Promise<void> {
  const hasWebgl2 = await page.evaluate(() => document.createElement('canvas').getContext('webgl2') !== null);
  if (browserName === 'chromium') expect(hasWebgl2).toBe(true);
  test.skip(!hasWebgl2, 'no WebGL2 in this browser');
}

/**
 * Makes each frame seem to last a thirtieth of a second, however long it takes to draw: without a graphics card, the
 * head would find itself too slow and stop moving. Also counts the frames.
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

/** How many frames the page draws in so many milliseconds, once `setEvenFrames` counts them. */
export async function countFrames(page: Page, duration: number): Promise<number> {
  const count = () => page.evaluate(() => Number(document.documentElement.dataset['frames']));
  const before = await count();
  await page.waitForTimeout(duration);
  return (await count()) - before;
}

/** Gives a list that grows with each error of the page. */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', ({ message }) => errors.push(message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

/** Puts the page in a background tab, or back in front. */
export const setHidden = (page: Page, isHidden: boolean) =>
  page.evaluate((hidden) => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
    document.dispatchEvent(new Event('visibilitychange'));
  }, isHidden);
