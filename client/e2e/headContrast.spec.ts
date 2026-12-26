/** The contrast of the text over the head and its room, whose colors only the drawn image tells. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { openPageAt } from './helpers/chatPage.ts';
import { expectActivity, HEAD_TEST_TIMEOUT, HEAD_WAIT, needWebgl2, waitForFade } from './helpers/headPage.ts';
import { visibleLines } from './helpers/headSlot.ts';
import { contrast, readPixels } from './helpers/pixels.ts';
import { askAndWait, SHORT_ANSWER_QUESTION, startRealisticApi } from './helpers/realisticApi.ts';
import { testWith } from './helpers/test.ts';

const test = testWith(startRealisticApi);

test.describe.configure(HEAD_TEST_TIMEOUT);
test.use({ hasWebgl2: true });

test.beforeEach(async ({ browserName, page }) => {
  await needWebgl2(page, browserName);
});

/** Leaves only what is behind the letters and their underlines. */
const WITHOUT_TEXT = `#chat-container * {
  border-color: transparent !important;
  color: transparent !important;
  text-decoration-color: transparent !important;
}`;

/** The lines with a contrast under 4.5, the minimum of WCAG for a text, on more than a twentieth of their pixels. */
async function paleLines(page: Page) {
  const lines = await visibleLines(page);
  const { colorAt, height, width } = await readPixels(page, { style: WITHOUT_TEXT });
  return lines
    .map(({ bottom, color, left, right, text, top }) => {
      const contrasts = [];
      for (let y = Math.max(0, Math.round(top)); y < Math.min(height, bottom); y++)
        for (let x = Math.max(0, Math.round(left)); x < Math.min(width, right); x++)
          contrasts.push(contrast(color, colorAt(x, y)));
      contrasts.sort((a, b) => a - b);
      return { contrast: contrasts[Math.floor(contrasts.length / 20)] ?? Infinity, text };
    })
    .filter((line) => line.contrast < 4.5);
}

async function expectReadableLines(page: Page) {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    // the language that is not in use is the palest text of the page, and the two are not at the same place
    for (const language of ['Français', 'English']) {
      await page.getByRole('radio', { name: language }).check();
      // the room changes color a moment after the text
      await expect.poll(() => paleLines(page), HEAD_WAIT).toStrictEqual([]);
    }
  }
}

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [620, 900],
  [768, 1024],
] as const) {
  test(`keeps every line readable at ${String(width)} × ${String(height)}, in both themes`, async ({ page }) => {
    await openPageAt(page, width, height);
    await expectActivity(page, 'idle');
    await waitForFade(page);
    await expectReadableLines(page);

    // the name then moves up beside the languages
    await askAndWait(page, SHORT_ANSWER_QUESTION);
    await expectReadableLines(page);
  });
}
