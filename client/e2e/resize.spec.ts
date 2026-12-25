/** What the visitor reads stays in view when the page changes size: a window, a phone that turns, a keyboard. */
import { expect } from '@playwright/test';

import { ask, boxOf, chat, chatInput, exchangeOf, openPageAt, suggestedReply } from './helpers/chatPage.ts';
import { headSlot } from './helpers/headSlot.ts';
import {
  askAndWait,
  askForLongAnswer,
  holdAnswer,
  SHORT_ANSWER_QUESTION,
  startRealisticApi,
} from './helpers/realisticApi.ts';
import { distanceToEnd, expectAtTop, waitForScrollEnd, wheel } from './helpers/scroll.ts';
import { testWith } from './helpers/test.ts';
import { pretendTouchScreen } from './helpers/touchScreen.ts';

const FIRST_QUESTION = 'How does Alex draw a harbor?';
const SECOND_QUESTION = 'With which compass?';
const LAST_QUESTION = 'And in the fog?';

/** A phone, upright then turned. */
const PORTRAIT = { height: 844, width: 390 };
const LANDSCAPE = { height: 390, width: 844 };

const test = testWith(startRealisticApi);

for (const [from, to] of [
  [LANDSCAPE, PORTRAIT],
  [
    { height: 700, width: 768 },
    { height: 1024, width: 768 },
  ],
  [
    { height: 900, width: 960 },
    { height: 900, width: 1440 },
  ],
] as const) {
  const sizes = `${String(from.width)} × ${String(from.height)} to ${String(to.width)} × ${String(to.height)}`;
  test(`keeps the question of a long answer under the head from ${sizes} and back`, async ({ api, page }) => {
    await openPageAt(page, from.width, from.height);
    await askForLongAnswer(page, api, LAST_QUESTION);

    for (const size of [to, from]) {
      await page.setViewportSize(size);
      await expect(headSlot(page)).toBeVisible();
      await expectAtTop(page, LAST_QUESTION);
    }
  });
}

test('keeps the end of the conversation in view when the page gets shorter or narrower', async ({ page }) => {
  await openPageAt(page, 1440, 900);
  for (let count = 0; count < 5; count += 1) await askAndWait(page, SHORT_ANSWER_QUESTION);

  for (const size of [
    { height: 500, width: 1440 },
    { height: 500, width: 860 },
    { height: 800, width: 390 },
  ]) {
    await page.setViewportSize(size);
    await expect.poll(() => distanceToEnd(page)).toBeLessThanOrEqual(1);
    await expect(chat(page).getByText('Alex lives in a small harbor').last()).toBeInViewport();
  }
});

test('gives the place of the head to the text while a keyboard is open, then goes back to the question', async ({
  api,
  page,
}) => {
  await pretendTouchScreen(page);
  await openPageAt(page, 390, 844);
  await askForLongAnswer(page, api, LAST_QUESTION);
  const html = page.locator('html');
  await chatInput(page).focus();
  await expect(html).not.toHaveAttribute('data-keyboard');

  await page.setViewportSize({ height: 500, width: 390 });
  await expect(html).toHaveAttribute('data-keyboard');
  await expect(headSlot(page)).toHaveCount(0);
  await expect(suggestedReply(page, 'Skills')).toBeHidden();
  await expect(chat(page).getByText(LAST_QUESTION)).toBeInViewport({ ratio: 1 });

  await page.setViewportSize({ height: 844, width: 390 });
  await expect(html).not.toHaveAttribute('data-keyboard');
  await expect(headSlot(page)).toBeVisible();
  await expectAtTop(page, LAST_QUESTION);
});

test('keeps in place the exchange that a visitor reads further up, whatever the width', async ({ api, page }) => {
  await openPageAt(page, 1440, 900);
  for (const question of [FIRST_QUESTION, SECOND_QUESTION, LAST_QUESTION]) await askForLongAnswer(page, api, question);
  // to the end of the first answer, with the second question under it
  const lastY = (await chat(page).getByText(LAST_QUESTION).boundingBox())?.y ?? NaN;
  const secondY = (await chat(page).getByText(SECOND_QUESTION).boundingBox())?.y ?? NaN;
  await wheel(page, secondY - lastY - 200);
  const exchange = chat(page).locator('section').filter({ hasText: FIRST_QUESTION });
  const place = async () => (await exchange.boundingBox())?.y ?? NaN;

  for (const size of [
    { height: 900, width: 1000 },
    { height: 844, width: 390 },
    { height: 900, width: 1440 },
  ]) {
    const before = await place();
    await page.setViewportSize(size);
    await page.waitForTimeout(300); // long enough for a scroll that would move it
    expect(Math.abs((await place()) - before)).toBeLessThanOrEqual(1);
  }
});

test('goes back to a short answer that the visitor tapped, once their phone is upright again', async ({ page }) => {
  await openPageAt(page, PORTRAIT.width, PORTRAIT.height);
  await askAndWait(page, SHORT_ANSWER_QUESTION);
  const exchange = exchangeOf(page, SHORT_ANSWER_QUESTION);
  const { y } = await boxOf(exchange);
  await exchange.click(); // as to open an event: the next scroll could be theirs

  for (const size of [LANDSCAPE, PORTRAIT]) {
    await page.setViewportSize(size);
    await waitForScrollEnd(page);
  }

  expect(Math.abs((await boxOf(exchange)).y - y)).toBeLessThanOrEqual(1);
});

test('stays at the question that the visitor tapped, even when Safari jumps to the first message as a phone turns', async ({
  api,
  page,
}) => {
  // On an iPhone that turns, a text as high as the page is already back at its start when the page hears about it:
  // Safari must apply the new width before the new height.
  await page.addInitScript(() => {
    window.addEventListener('resize', () => {
      document.querySelector('#message-list')?.scrollTo({ behavior: 'instant', top: 0 });
    });
  });
  await openPageAt(page, PORTRAIT.width, PORTRAIT.height);
  const answer = holdAnswer(api);
  await ask(page, LAST_QUESTION);
  await answer.finish(8); // it fits in the page of an upright phone, not of a turned one
  await expect(suggestedReply(page, 'Skills')).toBeVisible();
  await expectAtTop(page, LAST_QUESTION);
  await exchangeOf(page, LAST_QUESTION).click();

  for (const size of [LANDSCAPE, PORTRAIT]) {
    await page.setViewportSize(size);
    await waitForScrollEnd(page);
    await expectAtTop(page, LAST_QUESTION);
  }
});

test('keeps in place what a visitor reads above a short answer while their phone turns', async ({ api, page }) => {
  await openPageAt(page, PORTRAIT.width, PORTRAIT.height);
  await askForLongAnswer(page, api, FIRST_QUESTION);
  await askAndWait(page, SHORT_ANSWER_QUESTION);
  await wheel(page, -200);
  const exchange = exchangeOf(page, FIRST_QUESTION);
  const { y } = await boxOf(exchange);

  for (const size of [LANDSCAPE, PORTRAIT]) {
    await page.setViewportSize(size);
    await waitForScrollEnd(page);
    expect(Math.abs((await boxOf(exchange)).y - y)).toBeLessThanOrEqual(1);
  }
});

test('keeps in view the question that a visitor has started to scroll past when their phone turns', async ({
  api,
  page,
}) => {
  await openPageAt(page, PORTRAIT.width, PORTRAIT.height);
  await askForLongAnswer(page, api, FIRST_QUESTION);
  await askForLongAnswer(page, api, LAST_QUESTION);
  await wheel(page, 40);

  // what the bars of Safari leave to a turned phone: less than the height of the head above the question
  await page.setViewportSize({ height: 292, width: 844 });

  await waitForScrollEnd(page);
  await expect(chat(page).getByText(LAST_QUESTION)).toBeInViewport({ ratio: 1 });
});

test('keeps in place an answer that a visitor has started to read when a keyboard opens, then closes', async ({
  api,
  page,
}) => {
  await pretendTouchScreen(page);
  await openPageAt(page, PORTRAIT.width, PORTRAIT.height);
  await askForLongAnswer(page, api, FIRST_QUESTION);
  await askForLongAnswer(page, api, LAST_QUESTION);
  await wheel(page, 150);
  const question = chat(page).getByText(LAST_QUESTION);
  const { y } = await boxOf(question);
  await chatInput(page).focus();

  // the text takes the place of the head, then gives it back
  for (const [height, headCount] of [
    [430, 0],
    [PORTRAIT.height, 1],
  ] as const) {
    await page.setViewportSize({ height, width: PORTRAIT.width });
    await expect(headSlot(page)).toHaveCount(headCount);
    await waitForScrollEnd(page);
    expect(Math.abs((await boxOf(question)).y - y)).toBeLessThanOrEqual(1);
  }
});

test('does not mistake a phone that turns for a visitor who scrolls away from a growing answer', async ({
  api,
  page,
}) => {
  await openPageAt(page, PORTRAIT.width, PORTRAIT.height);
  // with so little text above the question, the page scrolls up in landscape, where the head needs less room
  await askAndWait(page, SHORT_ANSWER_QUESTION);
  const answer = holdAnswer(api);
  await ask(page, LAST_QUESTION);
  await answer.write(40);
  await expectAtTop(page, LAST_QUESTION);
  await wheel(page, 60);

  let count = 40;
  for (const size of [LANDSCAPE, PORTRAIT]) {
    await page.setViewportSize(size);
    count += 5;
    await answer.write(count);
    await expect(chat(page).getByText(`Buoy ${String(count)}.`)).toBeAttached();
    await page.waitForTimeout(300); // the scroll event comes later
    await expect(page.getByRole('button', { name: 'New answer' })).toHaveCount(0);
  }
  await expect(headSlot(page)).toBeVisible();
});
