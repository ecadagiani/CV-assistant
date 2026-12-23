/** The layout of the page, played against the real client: the text beside the head or under it, at every size. */
import { expect, test } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

import { chat, reply } from './chatPage.ts';
import { head, HEAD_WAIT } from './headPage.ts';
import { expectTextBesideHead, headSlot } from './headSlot.ts';
import { askAndWait, GREETING, LONG_QUESTION, NAME, openPage, SHORT_QUESTION, startPageApi } from './pageApi.ts';
import { pastMessages, pastText, serveHistory } from './pastConversation.ts';
import { distanceToEnd, readMask, scrollTop } from './scroll.ts';

let api: FakeApi;

test.beforeEach(async () => {
  api = await startPageApi();
});

test.afterEach(async () => {
  await api.close();
});

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [600, 900],
  [768, 1024],
  [839, 1000],
  [840, 700],
  [844, 390],
  [1024, 768],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
] as const) {
  test(`keeps every line inside a page of ${String(width)} × ${String(height)}, beside the head`, async ({ page }) => {
    await openPage(page, width, height);
    await expectTextBesideHead(page, width);

    await askAndWait(page, SHORT_QUESTION);
    await expectTextBesideHead(page, width);
    // nothing scrolls sideways but the replies
    const overflows = await page.locator('#message-list').evaluate((list) => list.scrollWidth - list.clientWidth);
    expect(overflows).toBeLessThanOrEqual(0);
  });
}

for (const [width, height, isSide] of [
  [844, 390, true],
  [720, 450, true],
  [768, 1024, false],
] as const) {
  test(`stands the head ${isSide ? 'beside' : 'above'} the text at ${String(width)} × ${String(height)}`, async ({
    page,
  }) => {
    await openPage(page, width, height);

    const slot = await headSlot(page).boundingBox();
    const name = await page.getByRole('heading', { level: 1, name: NAME }).boundingBox();
    if (!slot || !name) throw new TypeError('The page shows no head or no name');
    expect(slot.x > name.x + name.width).toBe(isSide);
    expect(slot.y + slot.height < name.y).toBe(!isSide);
    await expect(head(page)).toBeAttached(HEAD_WAIT);
  });
}

for (const [width, height] of [
  [390, 844],
  [768, 1024],
] as const) {
  test(`puts the greeting 20 px under the title at ${String(width)} × ${String(height)}, and the head above`, async ({
    page,
  }) => {
    await openPage(page, width, height);

    const title = page.getByRole('heading', { level: 1, name: NAME }).locator('..');
    // the greeting slides up to its place
    await expect(async () => {
      const { height = NaN, y = NaN } = (await title.boundingBox()) ?? {};
      const greeting = await chat(page).getByText(GREETING).boundingBox();
      expect((greeting?.y ?? NaN) - y - height).toBeCloseTo(20, 0);
    }).toPass({ timeout: 3000 });
    // 28 px under the band of the head, which keeps 6 px of it under the head itself
    const slot = await headSlot(page).boundingBox();
    expect(((await title.boundingBox())?.y ?? NaN) - (slot?.y ?? NaN) - (slot?.height ?? NaN)).toBeCloseTo(34, 0);
  });
}

test('stops at 1600 px and stays in the middle of a wide screen', async ({ page }) => {
  await openPage(page, 2560, 1440);

  const slot = await headSlot(page).boundingBox();
  const name = await page.getByRole('heading', { level: 1, name: NAME }).boundingBox();
  expect(name?.x).toBe(480 + 80);
  expect((slot?.x ?? 0) + (slot?.width ?? 0)).toBe(2560 - 480 - 16);
});

test('moves no line when the head leaves for a layout, then comes back', async ({ page }) => {
  await openPage(page, 768, 1024);
  await askAndWait(page, SHORT_QUESTION);
  await expect(headSlot(page)).toBeVisible();
  const firstAnswer = chat(page).getByText('Alex lives in a small harbor').first();
  const placeInText = async () => (await firstAnswer.boundingBox())?.y ?? NaN;
  const place = (await placeInText()) + (await scrollTop(page));

  await askAndWait(page, LONG_QUESTION);
  await expect(headSlot(page)).toHaveCount(0);
  expect((await placeInText()) + (await scrollTop(page))).toBeCloseTo(place, 0);

  await askAndWait(page, SHORT_QUESTION);
  await expect(headSlot(page)).toBeVisible();
  expect((await placeInText()) + (await scrollTop(page))).toBeCloseTo(place, 0);
});

test('shows a visitor who comes back as many whole exchanges as fit under the head', async ({ page }) => {
  await openPage(page, 390, 844);
  const visit = ['Where?', 'When?', 'How?', 'Why?'].map((question) => ({
    answers: [pastText(`${question}-answer`, `The answer to: ${question}`)],
    question,
  }));
  serveHistory(api, pastMessages(pastText('greeting', GREETING), [visit, []]), [
    { text: { en: 'Skills', fr: 'Skills' } },
  ]);
  await page.reload();
  await expect(reply(page, 'Skills')).toBeEnabled();
  await page.waitForTimeout(700); // the end of the veil, which Firefox starts from the top of the page

  const tops = await chat(page)
    .locator('section')
    .evaluateAll((exchanges) => exchanges.map((exchange) => exchange.getBoundingClientRect().top));
  const { clear } = await readMask(page);
  const first = tops.findIndex((top) => top >= clear);
  expect(tops[first]).toBeCloseTo(clear + 4, 0);
  expect(first).toBeLessThan(tops.length - 1);
  expect(await distanceToEnd(page)).toBeLessThanOrEqual(1);
});

test('stays in its place when what is past its edge takes the focus', async ({ page }) => {
  await openPage(page, 390, 844);

  const scrolled = await page.locator('#chat-container').evaluate((root) => {
    const below = document.createElement('button');
    below.style.cssText = 'position: absolute; top: calc(100% + 100px)';
    root.append(below);
    below.focus();
    return root.scrollTop;
  });
  expect(scrolled).toBe(0);
});

test('shows no head above the text on a low page', async ({ page }) => {
  await openPage(page, 500, 490);
  await expect(headSlot(page)).toHaveCount(0);
});

test('keeps the end of the conversation in view when the page gets shorter or narrower', async ({ page }) => {
  await openPage(page, 1440, 900);
  for (const question of [SHORT_QUESTION, SHORT_QUESTION, SHORT_QUESTION, SHORT_QUESTION, SHORT_QUESTION])
    await askAndWait(page, question);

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
