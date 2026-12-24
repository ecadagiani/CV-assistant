/** What the visitor reads stays on the page when the page changes its size, played against the real client. */
import { expect } from '@playwright/test';

import { ask, boxOf, chat, chatInput, exchangeOf, reply } from './helpers/chatPage.ts';
import { pretendTouchScreen } from './helpers/formApi.ts';
import { headSlot } from './helpers/headSlot.ts';
import { askAndWait, askLongQuestion, holdAnswer, openPage, SHORT_QUESTION, startPageApi } from './helpers/pageApi.ts';
import { expectAtTop, restingPlace, wheel } from './helpers/scroll.ts';
import { testWith } from './helpers/testWith.ts';

const QUESTIONS = ['How does Alex draw a harbor?', 'With which compass?', 'And in the fog?'];
const [FIRST = '', SECOND = '', LAST = ''] = QUESTIONS;

/** A phone, straight then turned. */
const PORTRAIT = { height: 844, width: 390 };
const LANDSCAPE = { height: 390, width: 844 };

const test = testWith(startPageApi);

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
  const name = `${String(from.width)} × ${String(from.height)} and ${String(to.width)} × ${String(to.height)}`;
  test(`keeps the question of a long answer under the head between ${name}`, async ({ api, page }) => {
    await openPage(page, from.width, from.height);
    await askLongQuestion(page, api, LAST);

    for (const size of [to, from]) {
      await page.setViewportSize(size);
      await expect(headSlot(page)).toBeVisible();
      await expectAtTop(page, LAST);
    }
  });
}

test('gives the place of the head to the text while a keyboard is open, then goes back to the question', async ({
  api,
  page,
}) => {
  // a phone: Playwright gives a coarse pointer to Chromium only
  await page.addInitScript(() => {
    const matches = window.matchMedia.bind(window);
    window.matchMedia = (query) => matches(query === '(pointer: coarse)' ? 'all' : query);
  });
  await openPage(page, 390, 844);
  await askLongQuestion(page, api, LAST);
  const html = page.locator('html');
  await chatInput(page).focus();
  await expect(html).not.toHaveAttribute('data-keyboard');

  await page.setViewportSize({ height: 500, width: 390 });
  await expect(html).toHaveAttribute('data-keyboard');
  await expect(headSlot(page)).toHaveCount(0);
  await expect(reply(page, 'Skills')).toBeHidden();
  await expect(chat(page).getByText(LAST)).toBeInViewport({ ratio: 1 });

  await page.setViewportSize({ height: 844, width: 390 });
  await expect(html).not.toHaveAttribute('data-keyboard');
  await expect(headSlot(page)).toBeVisible();
  await expectAtTop(page, LAST);
});

test('keeps in place the exchange that a visitor reads above, whatever the width', async ({ api, page }) => {
  await openPage(page, 1440, 900);
  for (const question of QUESTIONS) await askLongQuestion(page, api, question);
  // the end of the first answer, then the second question
  const second = chat(page).getByText(SECOND);
  const third = (await chat(page).getByText(LAST).boundingBox())?.y ?? NaN;
  await wheel(page, ((await second.boundingBox())?.y ?? NaN) - third - 200);
  const first = chat(page).locator('section').filter({ hasText: FIRST });
  const place = async () => (await first.boundingBox())?.y ?? NaN;

  for (const size of [
    { height: 900, width: 1000 },
    { height: 844, width: 390 },
    { height: 900, width: 1440 },
  ]) {
    const before = await place();
    await page.setViewportSize(size);
    await page.waitForTimeout(300); // the end of a scroll that would move it
    expect(Math.abs((await place()) - before)).toBeLessThanOrEqual(1);
  }
});

test('goes back to a short answer that the visitor has touched once their phone is straight again', async ({
  page,
}) => {
  await openPage(page, PORTRAIT.width, PORTRAIT.height);
  await askAndWait(page, SHORT_QUESTION);
  const exchange = exchangeOf(page, SHORT_QUESTION);
  const { y } = await boxOf(exchange);
  // a press, as to open an event: the next moves of the page can be theirs
  await exchange.click();

  for (const size of [LANDSCAPE, PORTRAIT]) {
    await page.setViewportSize(size);
    await restingPlace(page);
  }
  expect(Math.abs((await boxOf(exchange)).y - y)).toBeLessThanOrEqual(1);
});

test('stays at the question that the visitor has touched when Safari shows the start of the conversation in a turn', async ({
  api,
  page,
}) => {
  // on an iPhone, a text that was as high as the page is already back at its start when the page learns that it has
  // turned: Safari must lay it out at its new width before its new height
  await page.addInitScript(() => {
    window.addEventListener('resize', () => {
      document.querySelector('#message-list')?.scrollTo({ behavior: 'instant', top: 0 });
    });
  });
  await openPage(page, PORTRAIT.width, PORTRAIT.height);
  const answer = holdAnswer(api);
  await ask(page, LAST);
  await answer.finish(8); // it fits in the page of a phone that is straight, and not in the other one
  await expect(reply(page, 'Skills')).toBeVisible();
  await expectAtTop(page, LAST);
  await exchangeOf(page, LAST).click();

  for (const size of [LANDSCAPE, PORTRAIT]) {
    await page.setViewportSize(size);
    await restingPlace(page);
    await expectAtTop(page, LAST);
  }
});

test('keeps in place what a visitor reads above a short answer while their phone turns', async ({ api, page }) => {
  await openPage(page, PORTRAIT.width, PORTRAIT.height);
  await askLongQuestion(page, api, FIRST);
  await askAndWait(page, SHORT_QUESTION);
  await wheel(page, -200);
  const exchange = exchangeOf(page, FIRST);
  const { y } = await boxOf(exchange);

  for (const size of [LANDSCAPE, PORTRAIT]) {
    await page.setViewportSize(size);
    await restingPlace(page);
    expect(Math.abs((await boxOf(exchange)).y - y)).toBeLessThanOrEqual(1);
  }
});

test('keeps in sight the question that a visitor has started to pass when their phone turns', async ({ api, page }) => {
  await openPage(page, PORTRAIT.width, PORTRAIT.height);
  await askLongQuestion(page, api, FIRST);
  await askLongQuestion(page, api, LAST);
  await wheel(page, 40);

  // under the head, the question starts lower than the whole text of a phone that is turned, between the bars of Safari
  await page.setViewportSize({ height: 292, width: 844 });
  await restingPlace(page);
  await expect(chat(page).getByText(LAST)).toBeInViewport({ ratio: 1 });
});

test('keeps in place an answer that a visitor has started to read when a keyboard makes the window shorter', async ({
  api,
  page,
}) => {
  await pretendTouchScreen(page);
  await openPage(page, PORTRAIT.width, PORTRAIT.height);
  await askLongQuestion(page, api, FIRST);
  await askLongQuestion(page, api, LAST);
  await wheel(page, 150);
  const question = chat(page).getByText(LAST);
  const { y } = await boxOf(question);
  await chatInput(page).focus();

  // the text takes the place of the head, then gives it back
  for (const [height, nbHeads] of [
    [430, 0],
    [PORTRAIT.height, 1],
  ] as const) {
    await page.setViewportSize({ height, width: PORTRAIT.width });
    await expect(headSlot(page)).toHaveCount(nbHeads);
    await restingPlace(page);
    expect(Math.abs((await boxOf(question)).y - y)).toBeLessThanOrEqual(1);
  }
});

test('does not take the turn of a phone for a visitor who leaves the answer that they read', async ({ api, page }) => {
  await openPage(page, PORTRAIT.width, PORTRAIT.height);
  // little text above the question: the page moves up in landscape, where the head needs less room
  await askAndWait(page, SHORT_QUESTION);
  const answer = holdAnswer(api);
  await ask(page, LAST);
  await answer.write(40);
  await expectAtTop(page, LAST);
  await wheel(page, 60);

  let count = 40;
  for (const size of [LANDSCAPE, PORTRAIT]) {
    await page.setViewportSize(size);
    count += 5;
    await answer.write(count);
    await expect(chat(page).getByText(`Buoy ${String(count)}.`)).toBeAttached();
    await page.waitForTimeout(300); // the scroll event of the browser
    await expect(page.getByRole('button', { name: 'New answer' })).toHaveCount(0);
  }
  await expect(headSlot(page)).toBeVisible();
});
