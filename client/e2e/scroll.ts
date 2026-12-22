/** The scroll of the conversation, as the browser tests read it and as the visitor moves it. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

/** Where the conversation is scrolled. */
export const scrollTop = (page: Page) => page.locator('#message-list').evaluate((element) => element.scrollTop);
/** How far the conversation is above its end: up to 1 px at the end, as scrollTop has decimals and the heights are rounded. */
export const distanceToEnd = (page: Page) =>
  page.locator('#message-list').evaluate((element) => element.scrollHeight - element.clientHeight - element.scrollTop);

/** Scrolls up by the wheel of the visitor, and returns the position where the conversation stops. */
export async function wheelUp(page: Page, deltaY: number): Promise<number> {
  await page.locator('#message-list').hover();
  // a smooth scroll of the chat, or a chunk that comes just after the wheel, can cancel it: try again
  await expect(async () => {
    await page.mouse.wheel(0, -deltaY);
    await expect.poll(() => distanceToEnd(page), { timeout: 2000 }).toBeGreaterThan(400);
  }).toPass();
  let top = NaN;
  // two reads that give the same position: the scroll is over
  await expect.poll(async () => top === (top = await scrollTop(page))).toBe(true);
  return top;
}
