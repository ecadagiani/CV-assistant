/** The space that the layout gives to the head, and the lines of text that must not cross it. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { Color } from './pixels.ts';

import { boxOf } from './chatPage.ts';
import { readVeil } from './scroll.ts';

const PAGE_SLOT = ':has(> #message-list) > [aria-hidden]';
const WELCOME_SLOT = '#messages-container > [aria-hidden]';

/** The slot beside the conversation or above it, but not the one inside the welcome. */
export const pageHeadSlot = (page: Page) => page.locator(PAGE_SLOT);

/** The slot in use, which the page hides where it shows no head. */
export const headSlot = (page: Page) => page.locator(`${PAGE_SLOT}, ${WELCOME_SLOT}`).filter({ visible: true });

/** Each line of text that a visitor can read: not what the veil hides, nor what only a screen reader says. */
export const visibleLines = async (page: Page) =>
  page.locator('#chat-container').evaluate(
    (root, veilEnd) => {
      const list = root.querySelector('#message-list');
      if (!list) throw new TypeError('The page has no conversation');
      const shown = list.getBoundingClientRect();
      const isForScreenReader = (node: Node) => node instanceof Element && getComputedStyle(node).clipPath !== 'none';
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, (node) =>
        isForScreenReader(node) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
      );
      const lines = [];
      while (walker.nextNode()) {
        const { parentElement: parent, textContent } = walker.currentNode;
        if (walker.currentNode instanceof Element || !parent) continue;
        const range = document.createRange();
        range.selectNodeContents(walker.currentNode);
        const isInList = list.contains(parent);
        const isSuggestedReply = !isInList && parent.closest('footer button') !== null;
        const color = (getComputedStyle(parent).color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number) as Color;
        for (const { bottom, left, right, top } of range.getClientRects()) {
          if (isInList && (bottom <= veilEnd || top >= shown.bottom)) continue;
          lines.push({ bottom, color, isSuggestedReply, left, right, text: textContent ?? '', top });
        }
      }
      return lines;
    },
    (await readVeil(page)).showsFrom,
  );

/** Checks that the page shows the head, and that no line crosses it nor goes past the sides of the page. */
export async function expectNoLineOverHead(page: Page, width: number): Promise<void> {
  const lines = await visibleLines(page);
  expect(lines.length).toBeGreaterThan(3);
  // the suggested replies of a phone go past its side: their row scrolls
  expect(lines.filter((line) => !line.isSuggestedReply && (line.left < 0 || line.right > width))).toStrictEqual([]);

  await expect(headSlot(page)).toBeVisible();
  const slot = await boxOf(headSlot(page));
  const isOverHead = (line: (typeof lines)[number]) =>
    line.right > slot.x && line.left < slot.right && line.bottom > slot.y && line.top < slot.bottom;
  expect(lines.filter(isOverHead)).toStrictEqual([]);
}
