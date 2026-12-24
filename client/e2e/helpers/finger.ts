/** A finger on the page, for the browser tests of a touch screen. */
import type { Page } from '@playwright/test';

type Way = { across: number; down: number };

/** Slides one finger from this place, in px. Playwright moves a finger only in Chromium. */
export async function slideFinger(page: Page, from: { x: number; y: number }, { across, down }: Way): Promise<void> {
  const session = await page.context().newCDPSession(page);
  const at = (part: number) => [{ x: from.x + across * part, y: from.y + down * part }];
  await session.send('Input.dispatchTouchEvent', { touchPoints: at(0), type: 'touchStart' });
  for (const part of [0.2, 0.4, 0.6, 0.8, 1])
    await session.send('Input.dispatchTouchEvent', { touchPoints: at(part), type: 'touchMove' });
  await session.send('Input.dispatchTouchEvent', { touchPoints: [], type: 'touchEnd' });
  await session.detach();
}
