/** The text that stands over the room of the head, whose light and shadows are only known once they are drawn. */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';
import type { Color } from './pixels.ts';

import { expectActivity, HEAD_TEST_TIMEOUT, HEAD_WAIT, needWebgl2 } from './headPage.ts';
import { visibleLines } from './headSlot.ts';
import { askAndWait, GREETING, openPage, SHORT_QUESTION, startPageApi } from './pageApi.ts';
import { readPixels } from './pixels.ts';

let api: FakeApi;

test.describe.configure(HEAD_TEST_TIMEOUT);

test.beforeEach(async ({ browserName, page }) => {
  api = await startPageApi();
  await needWebgl2(page, browserName);
  // the links of the privacy line have colors that do not follow the theme
  api.handlers.init = (socket) => {
    socket.sendResponses({
      buttons: [{ text: { en: 'Skills', fr: 'Skills' } }],
      responses: [{ content: GREETING, date: '2026-12-07T10:00:00.000Z', id: 'init', type: 'TEXT_RESPONSE' }],
    });
  };
});

test.afterEach(async () => {
  await api.close();
});

/** The luminance of a color, from 0 to 1, as WCAG defines it. */
function luminance(color: Color): number {
  const [red, green, blue] = color.map((value) =>
    value <= 10 ? value / 3294.6 : ((value / 255 + 0.055) / 1.055) ** 2.4,
  ) as Color;
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(one: Color, other: Color): number {
  const [dark = 0, light = 0] = [luminance(one), luminance(other)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

/** What the text stands on, without its underlines. */
const WITHOUT_TEXT = `#chat-container * {
  border-color: transparent !important;
  color: transparent !important;
  text-decoration-color: transparent !important;
}`;

/** The lines whose contrast with what is behind them is too low, but for a few of their pixels. */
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

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [620, 900],
  [768, 1024],
] as const) {
  test(`leaves every line its contrast at ${String(width)} × ${String(height)}`, async ({ page }) => {
    await openPage(page, width, height);
    await expectActivity(page, 'idle');
    await page.waitForTimeout(700); // it fades in

    const checkContrast = async () => {
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme });
        // the language that is not in use is the palest text of the page, and each one has its place
        for (const language of ['Français', 'English']) {
          await page.getByRole('radio', { name: language }).check();
          // the head draws its room again a moment after the text has changed its colors
          await expect.poll(() => paleLines(page), HEAD_WAIT).toStrictEqual([]);
        }
      }
    };
    await checkContrast();
    // the name goes up beside the language
    await askAndWait(page, SHORT_QUESTION);
    await checkContrast();
  });
}
