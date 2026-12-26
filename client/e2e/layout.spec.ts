/** The layout of the page at every size: the text beside the head, or under it. */
import { expect } from '@playwright/test';

import { boxOf, chat, openPageAt, ownerName } from './helpers/chatPage.ts';
import { head, HEAD_WAIT } from './helpers/headPage.ts';
import { expectNoLineOverHead, headSlot } from './helpers/headSlot.ts';
import {
  askAndWait,
  GREETING,
  SHORT_ANSWER,
  SHORT_ANSWER_QUESTION,
  startRealisticApi,
  TIMELINE_QUESTION,
} from './helpers/realisticApi.ts';
import { expectNoSidewaysScroll, scrollTop } from './helpers/scroll.ts';
import { testWith } from './helpers/test.ts';

const test = testWith(startRealisticApi);

// phones, tablets and screens, with both sides of the breakpoints at 600 and 840 px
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
  test(`keeps every line inside a page of ${String(width)} × ${String(height)}, and none over the head`, async ({
    page,
  }) => {
    await openPageAt(page, width, height);
    await expectNoLineOverHead(page, width);

    await askAndWait(page, SHORT_ANSWER_QUESTION);
    await expectNoLineOverHead(page, width);
    await expectNoSidewaysScroll(page);
  });
}

for (const [width, height, isBeside] of [
  [844, 390, true],
  [720, 450, true],
  [768, 1024, false],
] as const) {
  test(`places the head ${isBeside ? 'beside' : 'above'} the text at ${String(width)} × ${String(height)}`, async ({
    page,
  }) => {
    await openPageAt(page, width, height);

    const slot = await boxOf(headSlot(page));
    const name = await boxOf(ownerName(page));
    expect(slot.x > name.right).toBe(isBeside);
    expect(slot.bottom < name.y).toBe(!isBeside);
    await expect(head(page)).toBeAttached(HEAD_WAIT);
  });
}

for (const [width, height] of [
  [390, 844],
  [768, 1024],
] as const) {
  test(`leaves 34 px between the head and the title, then 20 px to the greeting, at ${String(width)} × ${String(height)}`, async ({
    page,
  }) => {
    await openPageAt(page, width, height);

    const title = ownerName(page).locator('..');
    // the greeting slides up to its place
    await expect(async () => {
      const { height = NaN, y = NaN } = (await title.boundingBox()) ?? {};
      const greeting = await chat(page).getByText(GREETING).boundingBox();
      expect((greeting?.y ?? NaN) - y - height).toBeCloseTo(20, 0);
    }).toPass({ timeout: 3000 });
    // 28 px under the band of the head, which ends 6 px under the head itself
    const slot = await headSlot(page).boundingBox();
    expect(((await title.boundingBox())?.y ?? NaN) - (slot?.y ?? NaN) - (slot?.height ?? NaN)).toBeCloseTo(34, 0);
  });
}

test('is at most 1600 px wide, in the middle of a wide screen', async ({ page }) => {
  await openPageAt(page, 2560, 1440);

  const margin = (2560 - 1600) / 2;
  const slot = await headSlot(page).boundingBox();
  const name = await ownerName(page).boundingBox();
  expect(name?.x).toBe(margin + 80); // the padding of the text
  expect((slot?.x ?? 0) + (slot?.width ?? 0)).toBe(2560 - margin - 16); // the space on the right of the head
});

test('moves no line when the head leaves for a timeline, then comes back', async ({ page }) => {
  await openPageAt(page, 768, 1024);
  await askAndWait(page, SHORT_ANSWER_QUESTION);
  await expect(headSlot(page)).toBeVisible();
  const firstAnswer = chat(page).getByText(SHORT_ANSWER).first();
  const placeInText = async () => ((await firstAnswer.boundingBox())?.y ?? NaN) + (await scrollTop(page));
  const place = await placeInText();

  await askAndWait(page, TIMELINE_QUESTION);
  await expect(headSlot(page)).toHaveCount(0);
  expect(await placeInText()).toBeCloseTo(place, 0);

  await askAndWait(page, SHORT_ANSWER_QUESTION);
  await expect(headSlot(page)).toBeVisible();
  expect(await placeInText()).toBeCloseTo(place, 0);
});

test('does not scroll when an element below its edge takes the focus', async ({ page }) => {
  await openPageAt(page, 390, 844);

  const scrolled = await page.locator('#chat-container').evaluate((root) => {
    const below = document.createElement('button');
    below.style.cssText = 'position: absolute; top: calc(100% + 100px)';
    root.append(below);
    below.focus();
    return root.scrollTop;
  });

  expect(scrolled).toBe(0);
});

test('shows no head above the text in a window too short for both', async ({ page }) => {
  await openPageAt(page, 500, 490);

  await expect(headSlot(page)).toHaveCount(0);
});
