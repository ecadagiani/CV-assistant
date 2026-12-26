/** The scroll of the conversation: where it is, how a visitor moves it, and how it has moved. */
import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { chat, chatScroller } from './chatPage.ts';

export const scrollTop = (page: Page) => chatScroller(page).evaluate((list) => list.scrollTop);

/** Up to 1 px at the end of the conversation: scrollTop has decimals, and the two heights are rounded. */
export const distanceToEnd = (page: Page) =>
  chatScroller(page).evaluate((list) => list.scrollHeight - list.clientHeight - list.scrollTop);

/** Waits until a box has neither scrolled nor played an animation for ten frames, and gives its scrollTop. */
export const waitForScrollEndOf = (scroller: Locator): Promise<number> =>
  scroller.evaluate(async (box) => {
    let top = NaN;
    let stillFrameCount = 0;
    while (stillFrameCount < 10) {
      await new Promise(requestAnimationFrame);
      // over a keyboard, the box also has an animation on the timeline of its scroll (noPageDrag.ts), which never ends
      const isAnimated = box.getAnimations().some(({ timeline }) => timeline instanceof DocumentTimeline);
      stillFrameCount = box.scrollTop === top && !isAnimated ? stillFrameCount + 1 : 0;
      top = box.scrollTop;
    }
    return top;
  });

/** The same for the conversation, whose animation is the veil over its first lines. */
export const waitForScrollEnd = (page: Page): Promise<number> => waitForScrollEndOf(chatScroller(page));

/** Gives a smooth scroll the time to happen, so that a test can say that none did. */
export const waitForSmoothScroll = (page: Page) => page.waitForTimeout(700);

/** Turns the wheel of the mouse, upwards when deltaY is negative, and gives the scrollTop where the page stops. */
export async function wheel(page: Page, deltaY: number): Promise<number> {
  await chatScroller(page).hover();
  const hasMoved = (start: number, top: number) => (top - start) * Math.sign(deltaY) > 0;
  let start = NaN; // before the first turn
  // a smooth scroll of the chat, or a piece of text that comes right after the wheel, can cancel it: try again
  await expect(async () => {
    const top = await scrollTop(page);
    // the turn before was only late: without a graphics card, the first image of the head blocks the page for seconds
    if (hasMoved(start, top)) return;
    start = top;
    await page.mouse.wheel(0, deltaY);
    await expect.poll(async () => hasMoved(start, await scrollTop(page)), { timeout: 2000 }).toBe(true);
  }).toPass();
  return waitForScrollEnd(page);
}

/** The veil that fades the text out at the top of the conversation: where it starts to show, and where it is clear. */
export const readVeil = (page: Page) =>
  chatScroller(page).evaluate((list) => {
    const { top } = list.getBoundingClientRect();
    const [, showsFrom, clearFrom] =
      /^linear-gradient\(rgba\(0, 0, 0, 0\) ([\d.]+)px, rgb\([\d, ]+\) ([\d.]+)px/.exec(
        getComputedStyle(list).maskImage,
      ) ?? [];
    return { clearFrom: top + Number(clearFrom ?? 0), showsFrom: top + Number(showsFrom ?? 0) };
  });

/** Checks that a question stands where the chat scrolls to it: 4 px under the veil, with its answer below. */
export async function expectAtTop(page: Page, question: string): Promise<void> {
  const distanceToPlace = async () => {
    const box = await chat(page).getByText(question).last().boundingBox();
    return Math.abs((box?.y ?? NaN) - (await readVeil(page)).clearFrom - 4);
  };
  await expect.poll(distanceToPlace).toBeLessThanOrEqual(1);
}

/** How far a box can scroll sideways, in px. */
export const hiddenWidth = (box: Locator) => box.evaluate(({ clientWidth, scrollWidth }) => scrollWidth - clientWidth);

/** Checks that nothing in the conversation is wider than the page. */
export async function expectNoSidewaysScroll(page: Page): Promise<void> {
  expect(await hiddenWidth(chatScroller(page))).toBe(0);
}

/** Each new place of the conversation, from one frame to the next. */
type Moves = { lastExchangeTops: number[]; scrollTops: number[] };

/** Records the moves, for `readMoves`. Runs in the page: `page.evaluate`, or `page.addInitScript` before it loads. */
export function recordMoves(): void {
  const moves: Moves = { lastExchangeTops: [], scrollTops: [] };
  Object.assign(window, { moves });
  const add = (places: number[], place: number) => {
    if (place !== places.at(-1)) places.push(place);
  };
  const readFrame = () => {
    const list = document.querySelector('#message-list');
    const lastExchange = [...document.querySelectorAll('#messages-container section')].at(-1);
    if (list && lastExchange) {
      add(moves.scrollTops, list.scrollTop);
      add(moves.lastExchangeTops, Math.round(lastExchange.getBoundingClientRect().top));
    }
    requestAnimationFrame(readFrame);
  };
  readFrame();
}

export const readMoves = (page: Page) => page.evaluate(() => (window as unknown as { moves: Moves }).moves);
