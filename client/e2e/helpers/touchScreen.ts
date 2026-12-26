/** A phone, in the browser of a computer: its touch screen, its keyboard and a finger. */
import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

/**
 * Makes the scripts of the page believe that it is on a touch screen, where a window that gets shorter means an open
 * keyboard. The CSS still sees a mouse.
 */
export async function pretendTouchScreen(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const matchMedia = window.matchMedia.bind(window);
    window.matchMedia = (query) => {
      if (query === '(pointer: coarse)') return matchMedia('all');
      return matchMedia(query.includes('(pointer: fine)') ? 'not all' : query);
    };
  });
}

/** Presses a field, which opens the keyboard: this height is left to the page above it. */
export async function openKeyboard(page: Page, field: Locator, height: number): Promise<void> {
  await field.click();
  await page.setViewportSize({ height, width: page.viewportSize()?.width ?? 0 });
  await expect(page.locator('html')).toHaveAttribute('data-keyboard');
}

type Slide = { across: number; down: number };

/** Slides one finger from a place of the window, in px. Only in Chromium: Playwright has no such gesture elsewhere. */
export async function slideFinger(page: Page, from: { x: number; y: number }, { across, down }: Slide): Promise<void> {
  const session = await page.context().newCDPSession(page);
  const fingerAt = (part: number) => [{ x: from.x + across * part, y: from.y + down * part }];
  await session.send('Input.dispatchTouchEvent', { touchPoints: fingerAt(0), type: 'touchStart' });
  for (const part of [0.2, 0.4, 0.6, 0.8, 1])
    await session.send('Input.dispatchTouchEvent', { touchPoints: fingerAt(part), type: 'touchMove' });
  await session.send('Input.dispatchTouchEvent', { touchPoints: [], type: 'touchEnd' });
  await session.detach();
}
