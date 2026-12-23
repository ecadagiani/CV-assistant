/** What the visitor reads stays on the page when the page changes its size, played against the real client. */
import { expect, test } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

import { ask, chat, chatInput, reply } from './chatPage.ts';
import { headSlot } from './headSlot.ts';
import { askAndWait, askLongQuestion, holdAnswer, openPage, SHORT_QUESTION, startPageApi } from './pageApi.ts';
import { expectAtTop, wheel } from './scroll.ts';

const QUESTIONS = ['How does Alex draw a harbor?', 'With which compass?', 'And in the fog?'];
const [FIRST = '', SECOND = '', LAST = ''] = QUESTIONS;

let api: FakeApi;

test.beforeEach(async () => {
  api = await startPageApi();
});

test.afterEach(async () => {
  await api.close();
});

for (const [from, to] of [
  [
    { height: 390, width: 844 },
    { height: 844, width: 390 },
  ],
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
  test(`keeps the question of a long answer under the head between ${name}`, async ({ page }) => {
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

test('keeps in place the exchange that a visitor reads above, whatever the width', async ({ page }) => {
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

test('does not take the turn of a phone for a visitor who leaves the answer that they read', async ({ page }) => {
  await openPage(page, 390, 844);
  // little text above the question: the page moves up in landscape, where the head needs less room
  await askAndWait(page, SHORT_QUESTION);
  const answer = holdAnswer(api);
  await ask(page, LAST);
  await answer.write(40);
  await expectAtTop(page, LAST);
  await wheel(page, 60);

  let count = 40;
  for (const size of [
    { height: 390, width: 844 },
    { height: 844, width: 390 },
  ]) {
    await page.setViewportSize(size);
    count += 5;
    await answer.write(count);
    await expect(chat(page).getByText(`Buoy ${String(count)}.`)).toBeAttached();
    await page.waitForTimeout(300); // the scroll event of the browser
    await expect(page.getByRole('button', { name: 'New answer' })).toHaveCount(0);
  }
  await expect(headSlot(page)).toBeVisible();
});
