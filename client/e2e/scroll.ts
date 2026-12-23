/** The scroll of the conversation, as the browser tests read it and as the visitor moves it. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { chat } from './chatPage.ts';

/** Where the conversation is scrolled. */
export const scrollTop = (page: Page) => page.locator('#message-list').evaluate((element) => element.scrollTop);
/** How far the conversation is above its end: up to 1 px at the end, as scrollTop has decimals and the heights are rounded. */
export const distanceToEnd = (page: Page) =>
  page.locator('#message-list').evaluate((element) => element.scrollHeight - element.clientHeight - element.scrollTop);

/** Waits until two reads give the same position, the scroll is over, and returns it. */
export async function restingPlace(page: Page): Promise<number> {
  let top = NaN;
  await expect.poll(async () => top === (top = await scrollTop(page))).toBe(true);
  return top;
}

/** Scrolls by the wheel of the visitor, up when deltaY is negative, and returns the position where it stops. */
export async function wheel(page: Page, deltaY: number): Promise<number> {
  await page.locator('#message-list').hover();
  // a smooth scroll of the chat, or a chunk that comes just after the wheel, can cancel it: try again
  await expect(async () => {
    const start = await scrollTop(page);
    await page.mouse.wheel(0, deltaY);
    const moved = async () => ((await scrollTop(page)) - start) * Math.sign(deltaY);
    await expect.poll(moved, { timeout: 2000 }).toBeGreaterThan(0);
  }).toPass();
  return restingPlace(page);
}

/** Checks that the question stands where the chat stops to read its answer: 4 px under what hides the text. */
export async function expectAtTop(page: Page, question: string): Promise<void> {
  const distanceToPlace = async () => {
    const box = await chat(page).getByText(question).last().boundingBox();
    return Math.abs((box?.y ?? NaN) - (await readMask(page)).clear - 4);
  };
  await expect.poll(distanceToPlace).toBeLessThanOrEqual(1);
}

/** Where the text of the conversation starts to show, and where nothing hides it any more, from the top of the page. */
export const readMask = (page: Page) =>
  page.locator('#message-list').evaluate((list) => {
    const { top } = list.getBoundingClientRect();
    const [, hidden, clear] =
      /^linear-gradient\(rgba\(0, 0, 0, 0\) ([\d.]+)px, rgb\([\d, ]+\) ([\d.]+)px/.exec(
        getComputedStyle(list).maskImage,
      ) ?? [];
    return { clear: top + Number(clear ?? 0), hidden: top + Number(hidden ?? 0) };
  });
