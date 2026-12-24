/** What a visitor finds when they come back to their conversation, played against the real client. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { ServerMessage } from '@cv-assistant/contract/payloads.ts';

import { DENSE_TIMELINE } from '../test/helpers/denseTimeline.ts';
import { DATE } from '../test/helpers/textMessages.ts';
import { chat, reply } from './helpers/chatPage.ts';
import { GREETING, openPage, startPageApi } from './helpers/pageApi.ts';
import { pastMessages, pastText, serveHistory } from './helpers/pastConversation.ts';
import { expectAtTop, restingPlace } from './helpers/scroll.ts';
import { testWith } from './helpers/testWith.ts';

const FIRST_VISIT = Array.from({ length: 20 }, (_exchange, index) => ({
  answers: [pastText(`answer-${String(index)}`, 'It floats in front of the harbor. '.repeat(8))],
  question: `Where is buoy ${String(index + 1)}?`,
}));
const LAST_QUESTION = 'And at night?';
/** Longer than the page: nothing of it would show if the page went to its end. */
const LAST_ANSWER = 'Follow the lighthouse.\n\nIt turns.\n\n'.repeat(20);
const LAST_EXCHANGE = { answers: [pastText('last-answer', LAST_ANSWER)], question: LAST_QUESTION };
const CAREER: ServerMessage = {
  content: { events: DENSE_TIMELINE },
  date: DATE,
  id: 'career',
  type: 'TIMELINE',
};

const test = testWith(startPageApi);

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
    api,
    page,
  }) => {
    await openPage(page, width, height);
    serveHistory(api, pastMessages(pastText('greeting', GREETING), [FIRST_VISIT, [LAST_EXCHANGE], [], []]), [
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

test('goes back to the last question when Safari misses it, under a timeline that comes late', async ({
  api,
  page,
}) => {
  // when the text above grows, the browser moves the page to hold in place what shows. On an iPhone, Safari can go 40 px
  // too far as a timeline takes the place of the cells that wait for its code
  await page.addInitScript(() => {
    const missThePlace = new MutationObserver(() => {
      if (!document.querySelector('#message-list li')) return;
      missThePlace.disconnect();
      document.querySelector('#message-list')?.scrollBy({ behavior: 'instant', top: 40 });
    });
    missThePlace.observe(document, { childList: true, subtree: true });
  });
  await openPage(page, 390, 844);
  serveHistory(
    api,
    pastMessages(pastText('greeting', GREETING), [[{ answers: [CAREER], question: 'And before?' }], [LAST_EXCHANGE]]),
    [{ text: { en: 'Skills', fr: 'Compétences' } }],
  );
  const questionIsShown = Promise.withResolvers<undefined>();
  await page.route('**/assets/layouts-*.js', async (route) => {
    await questionIsShown.promise;
    await route.continue();
  });
  await page.reload({ waitUntil: 'commit' }); // the page has loaded only once it has this code
  await expectAtTop(page, LAST_QUESTION);

  questionIsShown.resolve(undefined);
  await expect(chat(page).getByRole('listitem').first()).toBeAttached();
  await restingPlace(page);
  await expectAtTop(page, LAST_QUESTION);

  for (const size of [
    { height: 390, width: 844 },
    { height: 844, width: 390 },
  ]) {
    await page.setViewportSize(size);
    await restingPlace(page);
    await expectAtTop(page, LAST_QUESTION);
  }
});
