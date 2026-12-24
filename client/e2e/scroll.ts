/** The scroll of the conversation, as the browser tests read it and as the visitor moves it. */
import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { chat } from './chatPage.ts';

/** Where the conversation is scrolled. */
export const scrollTop = (page: Page) => page.locator('#message-list').evaluate((element) => element.scrollTop);
/** How far the conversation is above its end: up to 1 px at the end, as scrollTop has decimals and the heights are rounded. */
export const distanceToEnd = (page: Page) =>
  page.locator('#message-list').evaluate((element) => element.scrollHeight - element.clientHeight - element.scrollTop);

/** Waits until neither the scroll of a box nor its own animations move, for ten images, and returns where it is scrolled. */
export const restingPlaceOf = (scroller: Locator): Promise<number> =>
  scroller.evaluate(async (box) => {
    let top = NaN;
    let nbStillImages = 0;
    while (nbStillImages < 10) {
      await new Promise(requestAnimationFrame);
      // over a keyboard, it also has an animation on the timeline of its scroll (still.ts), which never ends
      const isMoving = box.getAnimations().some(({ timeline }) => timeline instanceof DocumentTimeline);
      const isStill = box.scrollTop === top && !isMoving;
      nbStillImages = isStill ? nbStillImages + 1 : 0;
      top = box.scrollTop;
    }
    return top;
  });
/** The same for the conversation, whose animation is the veil over its lines. */
export const restingPlace = (page: Page): Promise<number> => restingPlaceOf(page.locator('#message-list'));

/** Scrolls by the wheel of the visitor, up when deltaY is negative, and returns the position where it stops. */
export async function wheel(page: Page, deltaY: number): Promise<number> {
  await page.locator('#message-list').hover();
  const isPast = (start: number, top: number) => (top - start) * Math.sign(deltaY) > 0;
  let start = await scrollTop(page);
  // a smooth scroll of the chat, or a chunk that comes just after the wheel, can cancel it: try again
  await expect(async () => {
    const top = await scrollTop(page);
    // the wheel before was only late: without a graphics card, the first image of the head holds the page for seconds
    if (isPast(start, top)) return;
    start = top;
    await page.mouse.wheel(0, deltaY);
    await expect.poll(async () => isPast(start, await scrollTop(page)), { timeout: 2000 }).toBe(true);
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
