/** A visitor who reads far above the last answer: the button that takes them back, and the head that makes room. */
import { expect } from '@playwright/test';
import { setTimeout as delay } from 'node:timers/promises';

import { ask, boxOf, chat, chatScroller, exchangeOf, latestAnswerButton, openPageAt } from './helpers/chatPage.ts';
import { headSlot } from './helpers/headSlot.ts';
import {
  askAndWait,
  askForLongAnswer,
  holdAnswer,
  SHORT_ANSWER_QUESTION,
  startRealisticApi,
} from './helpers/realisticApi.ts';
import { distanceToEnd, expectAtTop, scrollTop, waitForScrollEnd, wheel } from './helpers/scroll.ts';
import { testWith } from './helpers/test.ts';

const FIRST_QUESTION = 'How does Alex draw a harbor?';
const SECOND_QUESTION = 'With which compass?';
const THIRD_QUESTION = 'And in the fog?';

const test = testWith(startRealisticApi);

test('scrolls exactly to the question and brings the head back, while the answer still grows', async ({
  api,
  page,
}) => {
  await openPageAt(page, 390, 844);
  await askForLongAnswer(page, api, FIRST_QUESTION);
  const answer = holdAnswer(api);
  await ask(page, SECOND_QUESTION);
  await answer.write(30);
  await expectAtTop(page, SECOND_QUESTION);
  await wheel(page, -5000);
  await expect(headSlot(page)).toHaveCount(0);

  await latestAnswerButton(page).click();
  await expect(headSlot(page)).toBeVisible();
  for (let count = 31; count <= 60; count += 1) {
    await answer.write(count);
    await delay(20);
  }

  await expectAtTop(page, SECOND_QUESTION);
});

test('shows only while the last question is below the page', async ({ api, page }) => {
  await openPageAt(page, 1440, 900);
  await askForLongAnswer(page, api, FIRST_QUESTION);
  await askAndWait(page, SHORT_ANSWER_QUESTION);
  const lastQuestion = chat(page).getByText(SHORT_ANSWER_QUESTION).last();
  const { y: top } = await boxOf(lastQuestion);
  const { bottom } = await boxOf(chatScroller(page));

  // up, until the question stands 40 px above the bottom of the chat
  await wheel(page, top + 40 - bottom);
  await expect(lastQuestion).toBeInViewport();
  await expect(latestAnswerButton(page)).toHaveCount(0);

  // 60 px further up: the question is 20 px under the bottom
  await wheel(page, -60);
  await expect(lastQuestion).not.toBeInViewport();
  await expect(latestAnswerButton(page)).toBeVisible();

  // back to the question, before the end of the conversation: the page counts the last 8 px as the end
  await wheel(page, 60);
  await expect(latestAnswerButton(page)).toHaveCount(0);
  expect(await distanceToEnd(page)).toBeGreaterThan(8);
});

test('shows when an answer grows after the slightest scroll up, and nothing moves', async ({ api, page }) => {
  await openPageAt(page, 1440, 900);
  await askForLongAnswer(page, api, FIRST_QUESTION);
  const answer = holdAnswer(api);
  await ask(page, SECOND_QUESTION);
  await answer.write(3);
  await expect(exchangeOf(page, SECOND_QUESTION).getByText('Buoy 3.')).toBeInViewport();
  await waitForScrollEnd(page);
  const top = await wheel(page, -5);
  expect(await distanceToEnd(page)).toBeLessThanOrEqual(8); // the page still counts this as the end

  await answer.write(40);

  await expect(page.getByRole('button', { name: 'New answer' })).toBeVisible();
  expect(await scrollTop(page)).toBe(top);
});

test('keeps its arrow visible under the pointer', async ({ api, page }) => {
  await openPageAt(page, 1440, 900);
  await askForLongAnswer(page, api, FIRST_QUESTION);
  await askAndWait(page, SHORT_ANSWER_QUESTION);
  await wheel(page, -5000);

  await latestAnswerButton(page).hover();

  const [button, arrow] = await latestAnswerButton(page).evaluate((element) =>
    [element, ...element.querySelectorAll('span')].map((part) => {
      const { backgroundColor, color } = getComputedStyle(part);
      return { background: backgroundColor, color };
    }),
  );
  expect(arrow).toStrictEqual({ background: 'rgba(0, 0, 0, 0)', color: button?.color });
  expect(button?.color).not.toBe(button?.background);
});

test('disappears when a taller window shows the whole conversation', async ({ page }) => {
  await openPageAt(page, 1440, 500);
  for (let count = 0; count < 4; count += 1) await askAndWait(page, SHORT_ANSWER_QUESTION);
  await wheel(page, -5000);
  await expect(latestAnswerButton(page)).toBeVisible();

  await page.setViewportSize({ height: 1400, width: 1440 });

  await expect(latestAnswerButton(page)).toHaveCount(0);
});

test('gives the place of the head to the text that a visitor reads far above, without moving a line', async ({
  api,
  page,
}) => {
  await openPageAt(page, 768, 1024);
  for (const question of [FIRST_QUESTION, SECOND_QUESTION, THIRD_QUESTION]) await askForLongAnswer(page, api, question);
  await expect(headSlot(page)).toBeVisible();

  await wheel(page, -900);
  await expect(headSlot(page)).toHaveCount(0);
  const line = chat(page).getByText('Buoy 30.', { exact: true }).nth(1);
  const place = await line.boundingBox();

  // the head only comes back at the end: earlier, it would cover the line that they read on their way down
  const position = await scrollTop(page);
  await wheel(page, 900);
  await expect(headSlot(page)).toHaveCount(0);
  // the line has moved with the scroll, and no more
  expect(((await line.boundingBox())?.y ?? NaN) + (await scrollTop(page)) - position).toBeCloseTo(place?.y ?? NaN, 0);

  await wheel(page, 5000);
  await expect(headSlot(page)).toBeVisible();
});
