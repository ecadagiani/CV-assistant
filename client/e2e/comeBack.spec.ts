/** What a visitor finds when they come back to their conversation, played against the real client. */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

import { chat, reply } from './chatPage.ts';
import { GREETING, openPage, startPageApi } from './pageApi.ts';
import { pastMessages, pastText, serveHistory } from './pastConversation.ts';
import { expectAtTop } from './scroll.ts';

const FIRST_VISIT = Array.from({ length: 20 }, (_exchange, index) => ({
  answers: [pastText(`answer-${String(index)}`, 'It floats in front of the harbor. '.repeat(8))],
  question: `Where is buoy ${String(index + 1)}?`,
}));
const LAST_QUESTION = 'And at night?';
/** Longer than the page: nothing of it would show if the page went to its end. */
const LAST_ANSWER = 'Follow the lighthouse.\n\nIt turns.\n\n'.repeat(20);

let api: FakeApi;

test.beforeEach(async () => {
  api = await startPageApi();
});

test.afterEach(async () => {
  await api.close();
});

/** Notes where the conversation is scrolled in each image that shows it. Gives the function that reads these places. */
async function watchFirstImages(page: Page): Promise<() => Promise<number[]>> {
  await page.addInitScript(() => {
    const places: number[] = [];
    Object.assign(window, { places });
    const watch = () => {
      const list = document.querySelector('#message-list:has(section)');
      if (list) places.push(list.scrollTop);
      requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
  });
  return () => page.evaluate(() => (window as unknown as { places: number[] }).places);
}

for (const [width, height] of [
  [390, 844],
  [1440, 900],
] as const) {
  test(`shows at once the last question and its answer at ${String(width)} × ${String(height)}, whatever the visits since`, async ({
    page,
  }) => {
    await openPage(page, width, height);
    const lastExchange = { answers: [pastText('last-answer', LAST_ANSWER)], question: LAST_QUESTION };
    serveHistory(api, pastMessages(pastText('greeting', GREETING), [FIRST_VISIT, [lastExchange], [], []]), [
      { text: { en: 'Skills', fr: 'Compétences' } },
    ]);
    const readPlaces = await watchFirstImages(page);
    await page.reload();
    await expect(reply(page, 'Skills')).toBeEnabled();
    await page.waitForTimeout(700); // the time of a smooth scroll

    await expectAtTop(page, LAST_QUESTION);
    await expect(chat(page).getByText('Follow the lighthouse.').first()).toBeInViewport({ ratio: 1 });
    const places = await readPlaces();
    expect(Math.max(...places) - Math.min(...places)).toBeLessThanOrEqual(1);
  });
}
