/** The place of the head on the page, and the text that must not cross it. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

/** The room that the page gives to the head: none is visible where there is no head. */
export const headSlot = (page: Page) => page.locator('#head-slot, #welcome-head-slot').filter({ visible: true });

/** The boxes of the lines that can be read: those of the conversation only where its mask shows them. */
const visibleLines = (page: Page) =>
  page.locator('#chat-container').evaluate((root) => {
    const list = root.querySelector('#message-list');
    if (!list) throw new TypeError('The page has no conversation');
    const shown = list.getBoundingClientRect();
    const veil = parseFloat(getComputedStyle(list).getPropertyValue('--veil'));
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const lines: { bottom: number; isReply: boolean; left: number; right: number; text: string; top: number }[] = [];
    while (walker.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      const isInList = list.contains(walker.currentNode);
      // the replies of a phone go past its edge: they scroll sideways
      const isReply = !isInList && !!walker.currentNode.parentElement?.closest('footer button');
      for (const { bottom, left, right, top } of range.getClientRects()) {
        if (isInList && (bottom <= shown.top + veil || top >= shown.bottom)) continue;
        lines.push({ bottom, isReply, left, right, text: walker.currentNode.textContent ?? '', top });
      }
    }
    return lines;
  });

/** Checks that no line that can be read crosses the head, nor the sides of the page. */
export async function expectTextBesideHead(page: Page, width: number): Promise<void> {
  const lines = await visibleLines(page);
  expect(lines.length).toBeGreaterThan(3);
  expect(lines.filter((line) => !line.isReply && (line.left < 0 || line.right > width))).toStrictEqual([]);

  if ((await headSlot(page).count()) === 0) return;
  const slot = await headSlot(page).boundingBox();
  if (!slot) throw new TypeError('The room of the head has no box');
  const isOverHead = (line: (typeof lines)[number]) =>
    line.right > slot.x && line.left < slot.x + slot.width && line.bottom > slot.y && line.top < slot.y + slot.height;
  expect(lines.filter(isOverHead)).toStrictEqual([]);
}
