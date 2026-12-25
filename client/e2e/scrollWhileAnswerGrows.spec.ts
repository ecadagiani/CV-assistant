/** An answer that grows after the chat has scrolled to it: what the visitor reads stays in place. */
import { expect } from '@playwright/test';
import { setTimeout as delay } from 'node:timers/promises';

import { ask, chat, exchangeOf, openPageAt } from './helpers/chatPage.ts';
import {
  askAndWait,
  askForLongAnswer,
  holdAnswer,
  SHORT_ANSWER_QUESTION,
  startRealisticApi,
} from './helpers/realisticApi.ts';
import {
  distanceToEnd,
  expectAtTop,
  readMoves,
  recordMoves,
  scrollTop,
  waitForScrollEnd,
  wheel,
} from './helpers/scroll.ts';
import { testWith } from './helpers/test.ts';

const QUESTION = 'How does Alex draw a harbor?';

const test = testWith(startRealisticApi);

test('moves no line of a growing answer, even when it pushes the exchange above it out of the page', async ({
  api,
  page,
}) => {
  await openPageAt(page, 390, 844);
  await askAndWait(page, SHORT_ANSWER_QUESTION);
  const answer = holdAnswer(api);
  await ask(page, QUESTION);
  await answer.write(1);
  await expectAtTop(page, QUESTION);
  await page.evaluate(recordMoves);

  for (let count = 2; count <= 40; count += 1) {
    await answer.write(count);
    await delay(30);
  }

  const { lastExchangeTops } = await readMoves(page);
  expect(Math.max(...lastExchangeTops) - Math.min(...lastExchangeTops)).toBeLessThanOrEqual(1);
  await expectAtTop(page, QUESTION);
});

test('scrolls to a new question without a jump while its answer is already streaming', async ({ api, page }) => {
  await openPageAt(page, 390, 844);
  await askAndWait(page, SHORT_ANSWER_QUESTION);
  const answer = holdAnswer(api);
  await page.evaluate(recordMoves);

  await ask(page, QUESTION);
  for (let count = 1; count <= 40; count += 1) {
    await answer.write(count);
    await delay(20);
  }
  await expectAtTop(page, QUESTION);

  // the last exchange is first the one before, then the new one, which goes up from the bottom of the page
  const { lastExchangeTops } = await readMoves(page);
  const wayUp = lastExchangeTops.slice(lastExchangeTops.indexOf(Math.max(...lastExchangeTops)));
  expect(wayUp).toStrictEqual(wayUp.toSorted((one, other) => other - one));
});

test('jumps to a new question, then follows its answer, for a visitor who asks for less motion', async ({
  api,
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openPageAt(page, 1440, 900);
  await askForLongAnswer(page, api, SHORT_ANSWER_QUESTION);
  const answer = holdAnswer(api);
  await page.evaluate(recordMoves);

  await ask(page, QUESTION);
  await expect(chat(page).getByText(QUESTION)).toBeInViewport();
  await waitForScrollEnd(page);
  // one place for the exchange before, and one for the new one
  expect((await readMoves(page)).lastExchangeTops).toHaveLength(2);

  await answer.write(10);
  await expect(exchangeOf(page, QUESTION).getByText('Buoy 10.', { exact: true })).toBeAttached();
  await expect.poll(() => distanceToEnd(page)).toBeLessThanOrEqual(1);
});

test('does not move a visitor who reads further down a long answer while it grows', async ({ api, page }) => {
  await openPageAt(page, 390, 844);
  const answer = holdAnswer(api);
  await ask(page, QUESTION);
  await answer.write(40);
  await expectAtTop(page, QUESTION);
  const place = await wheel(page, 300);

  for (let count = 41; count <= 60; count += 1) {
    await answer.write(count);
    await delay(20);
  }

  await expect(chat(page).getByText('Buoy 60.')).toBeAttached();
  expect(await scrollTop(page)).toBe(place);
});

for (const [width, height] of [
  [390, 844],
  [1440, 900],
] as const) {
  test(`shows the end of an answer that gets taller after it has appeared, at ${String(width)} × ${String(height)}`, async ({
    api,
    page,
  }) => {
    await openPageAt(page, width, height);
    await askForLongAnswer(page, api, QUESTION);
    await askAndWait(page, SHORT_ANSWER_QUESTION);

    // like a timeline, which places its cards once it has measured them
    await chat(page)
      .getByText('Alex lives in a small harbor')
      .evaluate((answer: HTMLElement) => {
        answer.style.paddingBottom = '88px';
      });

    await expect.poll(() => distanceToEnd(page)).toBeLessThanOrEqual(1);
    // on the phone, the answer grows into the free room under it
    if (width === 390) await expectAtTop(page, SHORT_ANSWER_QUESTION);
  });
}
