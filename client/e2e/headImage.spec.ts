/** The image of the head, drawn by the real shaders in the real page: where it is, its light and its colors. */
import { expect } from '@playwright/test';

import { boxOf } from './helpers/chatPage.ts';
import { expectActivity, HEAD_TEST_TIMEOUT, HEAD_WAIT, needWebgl2 } from './helpers/headPage.ts';
import { boundsOf, largestChange, meanLight, readImage } from './helpers/headPixels.ts';
import { headSlot } from './helpers/headSlot.ts';
import {
  askAndWait,
  BUTTONS,
  GREETING,
  LONG_QUESTION,
  NAME,
  openPage,
  SHORT_QUESTION,
  startPageApi,
  TIMELINE,
} from './helpers/pageApi.ts';
import { pastMessages, pastText, serveHistory } from './helpers/pastConversation.ts';
import { testWith } from './helpers/testWith.ts';

const test = testWith(startPageApi);

test.describe.configure(HEAD_TEST_TIMEOUT);
test.use({ hasWebgl2: true });

test.beforeEach(async ({ browserName, page }) => {
  await needWebgl2(page, browserName);
});

for (const [layout, width, height] of [
  ['beside', 1440, 900],
  ['above', 390, 844],
] as const) {
  test(`draws the head in its room, ${layout} the text, in both themes`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await openPage(page, width, height);
    await expectActivity(page, 'idle');
    await page.waitForTimeout(700); // it fades in

    const inLight = await readImage(page);
    const cells = inLight.filter(({ isCells }) => isCells);
    const box = boundsOf(cells);
    const slot = await boxOf(headSlot(page));
    // as high as its room, and in the middle of it
    expect(Math.abs(box.top - slot.y)).toBeLessThan(25);
    expect(Math.abs(box.bottom - slot.bottom)).toBeLessThan(25);
    expect(box.left).toBeGreaterThanOrEqual(slot.x - 10);
    expect(box.right).toBeLessThanOrEqual(slot.right + 10);
    expect(Math.abs((box.left + box.right - slot.x - slot.right) / 2)).toBeLessThan(25);
    expect(box.right - box.left).toBeGreaterThan((box.bottom - box.top) / 2);

    await page.emulateMedia({ colorScheme: 'dark' });
    await page.waitForTimeout(700);

    const inDark = await readImage(page);
    const wallIn = (image: typeof inDark) => meanLight(image.filter(({ isCells }) => !isCells));
    expect(wallIn(inLight)).toBeGreaterThan(180);
    expect(wallIn(inDark)).toBeLessThan(80);
    // the light comes from above: it is on the forehead, and the neck is in the shade
    for (const image of [inLight, inDark]) {
      const face = image.filter(({ isCells }) => isCells);
      const { bottom, top } = boundsOf(face);
      const quarter = (bottom - top) / 4;
      const forehead = meanLight(face.filter(({ y }) => y < top + quarter));
      expect(forehead - meanLight(face.filter(({ y }) => y >= bottom - quarter))).toBeGreaterThan(40);
    }
  });
}

test('stands behind the text of the page', async ({ page }) => {
  await openPage(page, 390, 844);
  await expectActivity(page, 'idle');
  await page.waitForTimeout(700); // it fades in

  const clip = await boxOf(page.getByRole('heading', { level: 1, name: NAME }));
  const withName = await page.screenshot({ clip });
  const withoutName = await page.screenshot({ clip, style: 'h1 { visibility: hidden !important }' });
  expect(withName.equals(withoutName)).toBe(false);
});

const isCells = ({ isCells: isDrawn }: { isCells: boolean }) => isDrawn;

for (const colorScheme of ['light', 'dark'] as const) {
  test(`keeps its colors beside a timeline, in ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await openPage(page, 1440, 900);
    await expectActivity(page, 'idle');
    await page.waitForTimeout(700); // it fades in
    const welcome = await readImage(page);

    await askAndWait(page, LONG_QUESTION);
    await expectActivity(page, 'reading');
    await page.waitForTimeout(700); // its colors would fade

    expect(largestChange(welcome, await readImage(page))).toBeLessThan(1);
  });
}

test('leaves the room of a phone to a timeline, then comes back', async ({ page }) => {
  await openPage(page, 390, 844);
  await askAndWait(page, LONG_QUESTION);
  await expectActivity(page, 'reading');

  expect((await readImage(page)).filter(isCells)).toStrictEqual([]);

  await askAndWait(page, SHORT_QUESTION);
  await expectActivity(page, 'idle');

  const { bottom, top } = boundsOf((await readImage(page)).filter(isCells));
  const slot = await boxOf(headSlot(page));
  expect(Math.abs(top - slot.y)).toBeLessThan(25);
  expect(Math.abs(bottom - slot.bottom)).toBeLessThan(25);
});

test('leaves the same room behind it on a phone that has turned as on a page that opens there', async ({
  api,
  page,
}) => {
  const visit = [{ answers: [TIMELINE], question: LONG_QUESTION }];
  serveHistory(api, pastMessages(pastText('greeting', GREETING), [visit]), BUTTONS);
  await openPage(page, 390, 844);
  await expectActivity(page, 'reading');
  await page.waitForTimeout(700); // it fades in
  const opened = await readImage(page);

  await page.setViewportSize({ height: 390, width: 844 });
  await expect.poll(async () => (await readImage(page)).some(isCells), HEAD_WAIT).toBe(true);
  await page.setViewportSize({ height: 844, width: 390 });

  await expect.poll(async () => largestChange(opened, await readImage(page)), HEAD_WAIT).toBeLessThan(1);
});
