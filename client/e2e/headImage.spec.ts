/** The image of the head that the shaders draw: where it stands, its light and its colors. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { boxOf, openPageAt, ownerName } from './helpers/chatPage.ts';
import { expectActivity, HEAD_TEST_TIMEOUT, HEAD_WAIT, needWebgl2, waitForFade } from './helpers/headPage.ts';
import { boundsOf, headOf, largestChange, meanLight, readImage, roomOf } from './helpers/headPixels.ts';
import { headSlot } from './helpers/headSlot.ts';
import { pastMessages, pastText, serveHistory } from './helpers/pastConversation.ts';
import {
  askAndWait,
  BUTTONS,
  GREETING,
  SHORT_ANSWER_QUESTION,
  startRealisticApi,
  TIMELINE,
  TIMELINE_QUESTION,
} from './helpers/realisticApi.ts';
import { testWith } from './helpers/test.ts';

const test = testWith(startRealisticApi);

test.describe.configure(HEAD_TEST_TIMEOUT);
test.use({ hasWebgl2: true });

test.beforeEach(async ({ browserName, page }) => {
  await needWebgl2(page, browserName);
});

type Image = Awaited<ReturnType<typeof readImage>>;

/** Checks that the head is as high as the slot that the layout gives it, and gives the places of both. */
async function expectFullHeight(page: Page, image: Image) {
  const bounds = boundsOf(headOf(image));
  const slot = await boxOf(headSlot(page));
  expect(Math.abs(bounds.top - slot.y)).toBeLessThan(25);
  expect(Math.abs(bounds.bottom - slot.bottom)).toBeLessThan(25);
  return { bounds, slot };
}

/** Checks that the light comes from above: the forehead is lighter than the neck. */
function expectLightFromAbove(image: Image) {
  const cells = headOf(image);
  const { bottom, top } = boundsOf(cells);
  const quarter = (bottom - top) / 4;
  const forehead = meanLight(cells.filter(({ y }) => y < top + quarter));
  const neck = meanLight(cells.filter(({ y }) => y >= bottom - quarter));
  expect(forehead - neck).toBeGreaterThan(40);
}

for (const [layout, width, height] of [
  ['beside', 1440, 900],
  ['above', 390, 844],
] as const) {
  test(`stands in the middle of its room, ${layout} the text, lit from above in both themes`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await openPageAt(page, width, height);
    await expectActivity(page, 'idle');
    await waitForFade(page);

    const inLight = await readImage(page);
    const { bounds, slot } = await expectFullHeight(page, inLight);
    expect(bounds.left).toBeGreaterThanOrEqual(slot.x - 10);
    expect(bounds.right).toBeLessThanOrEqual(slot.right + 10);
    expect(Math.abs((bounds.left + bounds.right - slot.x - slot.right) / 2)).toBeLessThan(25);
    expect(bounds.right - bounds.left).toBeGreaterThan((bounds.bottom - bounds.top) / 2);

    await page.emulateMedia({ colorScheme: 'dark' });
    await waitForFade(page);

    const inDark = await readImage(page);
    expect(meanLight(roomOf(inLight))).toBeGreaterThan(180);
    expect(meanLight(roomOf(inDark))).toBeLessThan(80);
    expectLightFromAbove(inLight);
    expectLightFromAbove(inDark);
  });
}

test('stands behind the text of the page', async ({ page }) => {
  await openPageAt(page, 390, 844);
  await expectActivity(page, 'idle');
  await waitForFade(page);

  const clip = await boxOf(ownerName(page));
  const withName = await page.screenshot({ clip });
  const withoutName = await page.screenshot({ clip, style: 'h1 { visibility: hidden !important }' });
  expect(withName.equals(withoutName)).toBe(false);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`keeps its colors beside a timeline, in ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await openPageAt(page, 1440, 900);
    await expectActivity(page, 'idle');
    await waitForFade(page);
    const welcome = await readImage(page);

    await askAndWait(page, TIMELINE_QUESTION);
    await expectActivity(page, 'reading');
    await waitForFade(page);

    expect(largestChange(welcome, await readImage(page))).toBeLessThan(1);
  });
}

test('leaves the page of a phone to a timeline, then comes back', async ({ page }) => {
  await openPageAt(page, 390, 844);
  await askAndWait(page, TIMELINE_QUESTION);
  await expectActivity(page, 'reading');
  expect(headOf(await readImage(page))).toStrictEqual([]);

  await askAndWait(page, SHORT_ANSWER_QUESTION);
  await expectActivity(page, 'idle');
  await expectFullHeight(page, await readImage(page));
});

test('leaves the same empty room on a phone that turns and turns back as when the page opens', async ({
  api,
  page,
}) => {
  const visit = [{ answers: [TIMELINE], question: TIMELINE_QUESTION }];
  serveHistory(api, pastMessages(pastText('greeting', GREETING), [visit]), BUTTONS);
  await openPageAt(page, 390, 844);
  await expectActivity(page, 'reading');
  await waitForFade(page);
  const atOpening = await readImage(page);

  await page.setViewportSize({ height: 390, width: 844 });
  await expect.poll(async () => headOf(await readImage(page)).length > 0, HEAD_WAIT).toBe(true);
  await page.setViewportSize({ height: 844, width: 390 });

  await expect.poll(async () => largestChange(atOpening, await readImage(page)), HEAD_WAIT).toBeLessThan(1);
});
