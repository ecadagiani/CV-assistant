/** The place of the head on the page, and the text that must not cross it. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { Color } from './pixels.ts';

import { readMask } from './scroll.ts';

/** The room that the page gives to the head: none is visible where there is no head. */
export const headSlot = (page: Page) => page.locator('#head-slot, #welcome-head-slot').filter({ visible: true });

/** The lines that can be read, with their boxes: those of the conversation only where its mask shows them. */
export const visibleLines = async (page: Page) =>
  page.locator('#chat-container').evaluate(
    (root, maskEnd) => {
      const list = root.querySelector('#message-list');
      if (!list) throw new TypeError('The page has no conversation');
      const shown = list.getBoundingClientRect();
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const lines = [];
      while (walker.nextNode()) {
        const range = document.createRange();
        range.selectNodeContents(walker.currentNode);
        const { parentElement: parent, textContent } = walker.currentNode;
        if (!parent) continue;
        const isInList = list.contains(parent);
        // the replies of a phone go past its edge: they scroll sideways
        const isReply = !isInList && parent.closest('footer button') !== null;
        const color = (getComputedStyle(parent).color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number) as Color;
        for (const { bottom, left, right, top } of range.getClientRects()) {
          if (isInList && (bottom <= maskEnd || top >= shown.bottom)) continue;
          lines.push({ bottom, color, isReply, left, right, text: textContent ?? '', top });
        }
      }
      return lines;
    },
    (await readMask(page)).hidden,
  );

/** Checks that the page shows the head, and that no line that can be read crosses it, nor the sides of the page. */
export async function expectTextBesideHead(page: Page, width: number): Promise<void> {
  const lines = await visibleLines(page);
  expect(lines.length).toBeGreaterThan(3);
  expect(lines.filter((line) => !line.isReply && (line.left < 0 || line.right > width))).toStrictEqual([]);

  await expect(headSlot(page)).toBeVisible();
  const slot = await headSlot(page).boundingBox();
  if (!slot) throw new TypeError('The room of the head has no box');
  const isOverHead = (line: (typeof lines)[number]) =>
    line.right > slot.x && line.left < slot.x + slot.width && line.bottom > slot.y && line.top < slot.y + slot.height;
  expect(lines.filter(isOverHead)).toStrictEqual([]);
}
