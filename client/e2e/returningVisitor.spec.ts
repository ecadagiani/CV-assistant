/** What visitors find when they come back to their conversation: their last question and its answer. */
import { expect } from '@playwright/test';

import type { ServerMessage } from '@cv-assistant/contract/payloads.ts';

import { DATE } from '../test/helpers/textMessages.ts';
import { chat, openPageAt, suggestedReply } from './helpers/chatPage.ts';
import { DENSE_TIMELINE } from './helpers/denseTimeline.ts';
import { SKILLS_BUTTON } from './helpers/fakeApi.ts';
import { holdRequests } from './helpers/network.ts';
import { pastMessages, pastText, serveHistory } from './helpers/pastConversation.ts';
import { GREETING, startRealisticApi } from './helpers/realisticApi.ts';
import {
  distanceToEnd,
  expectAtTop,
  readMoves,
  readVeil,
  recordMoves,
  waitForScrollEnd,
  waitForSmoothScroll,
} from './helpers/scroll.ts';
import { testWith } from './helpers/test.ts';

const FIRST_VISIT = Array.from({ length: 20 }, (_exchange, index) => ({
  answers: [pastText(`answer-${String(index)}`, 'It floats in front of the harbor. '.repeat(8))],
  question: `Where is buoy ${String(index + 1)}?`,
}));
const LAST_QUESTION = 'And at night?';
/** Longer than the page: at its end, its first line would not show. */
const LAST_ANSWER = 'Follow the lighthouse.\n\nIt turns.\n\n'.repeat(20);
const LAST_EXCHANGE = { answers: [pastText('last-answer', LAST_ANSWER)], question: LAST_QUESTION };
const CAREER: ServerMessage = {
  content: { events: DENSE_TIMELINE },
  date: DATE,
  id: 'career',
  type: 'TIMELINE',
};

const test = testWith(startRealisticApi);

for (const [width, height] of [
  [390, 844],
  [1440, 900],
] as const) {
  test(`opens straight on the last question and its answer at ${String(width)} × ${String(height)}, even after visits without a question`, async ({
    api,
    page,
  }) => {
    await openPageAt(page, width, height);
    serveHistory(api, pastMessages(pastText('greeting', GREETING), [FIRST_VISIT, [LAST_EXCHANGE], [], []]), [
      SKILLS_BUTTON,
    ]);
    await page.addInitScript(recordMoves);

    await page.reload();
    await expect(suggestedReply(page, 'Skills')).toBeEnabled();
    await waitForSmoothScroll(page);

    await expectAtTop(page, LAST_QUESTION);
    await expect(chat(page).getByText('Follow the lighthouse.').first()).toBeInViewport({ ratio: 1 });
    const { scrollTops } = await readMoves(page);
    expect(Math.max(...scrollTops) - Math.min(...scrollTops)).toBeLessThanOrEqual(1);
  });
}

test('shows as many whole exchanges as fit under the head, when the last ones are short', async ({ api, page }) => {
  await openPageAt(page, 390, 844);
  const visit = ['Where?', 'When?', 'How?', 'Why?'].map((question) => ({
    answers: [pastText(`${question}-answer`, `The answer to: ${question}`)],
    question,
  }));
  serveHistory(api, pastMessages(pastText('greeting', GREETING), [visit, []]), [
    { text: { en: 'Skills', fr: 'Skills' } },
  ]);

  await page.reload();
  await expect(suggestedReply(page, 'Skills')).toBeEnabled();
  await waitForScrollEnd(page); // in Firefox, the veil first comes down from the top of the page

  const tops = await chat(page)
    .locator('section')
    .evaluateAll((exchanges) => exchanges.map((exchange) => exchange.getBoundingClientRect().top));
  const { clearFrom } = await readVeil(page);
  const first = tops.findIndex((top) => top >= clearFrom);
  expect(tops[first]).toBeCloseTo(clearFrom + 4, 0);
  expect(first).toBeLessThan(tops.length - 1);
  expect(await distanceToEnd(page)).toBeLessThanOrEqual(1);
});

test('goes back to the last question when Safari misses it, as a timeline above it loads late', async ({
  api,
  page,
}) => {
  // When a text above the page grows, the browser scrolls to keep in place what is on screen. On an iPhone, Safari can
  // go 40 px too far as a timeline replaces its loading cells.
  await page.addInitScript(() => {
    const goTooFar = new MutationObserver(() => {
      if (!document.querySelector('#message-list li')) return;
      goTooFar.disconnect();
      document.querySelector('#message-list')?.scrollBy({ behavior: 'instant', top: 40 });
    });
    goTooFar.observe(document, { childList: true, subtree: true });
  });
  await openPageAt(page, 390, 844);
  serveHistory(
    api,
    pastMessages(pastText('greeting', GREETING), [[{ answers: [CAREER], question: 'And before?' }], [LAST_EXCHANGE]]),
    [SKILLS_BUTTON],
  );

  await test.step('the last question shows before the timeline has loaded', async () => {
    const releaseTallAnswers = await holdRequests(page, '**/assets/tallAnswers-*.js');
    await page.reload({ waitUntil: 'commit' }); // the load event waits for this file
    await expectAtTop(page, LAST_QUESTION);
    releaseTallAnswers();
  });

  await test.step('the timeline arrives above it', async () => {
    await expect(chat(page).getByRole('listitem').first()).toBeAttached();
    await waitForScrollEnd(page);
    await expectAtTop(page, LAST_QUESTION);
  });

  await test.step('the phone turns, then turns back', async () => {
    for (const size of [
      { height: 390, width: 844 },
      { height: 844, width: 390 },
    ]) {
      await page.setViewportSize(size);
      await waitForScrollEnd(page);
      await expectAtTop(page, LAST_QUESTION);
    }
  });
});
