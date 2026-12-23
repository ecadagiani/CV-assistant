/** The image of the head, drawn by the real shaders in the real page: where it is, its light and its colors. */
import { expect, test } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

import { expectActivity, HEAD_TEST_TIMEOUT, needWebgl2 } from './headPage.ts';
import { boxOf, meanLight, readImage, slotBox } from './headPixels.ts';
import { askAndWait, LONG_QUESTION, NAME, openPage, SHORT_QUESTION, startPageApi } from './pageApi.ts';

let api: FakeApi;

test.describe.configure(HEAD_TEST_TIMEOUT);

test.beforeEach(async ({ browserName, page }) => {
  api = await startPageApi();
  await needWebgl2(page, browserName);
});

test.afterEach(async () => {
  await api.close();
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
    const box = boxOf(cells);
    const slot = await slotBox(page);
    // as high as its room, and in the middle of it
    expect(Math.abs(box.top - slot.top)).toBeLessThan(25);
    expect(Math.abs(box.bottom - slot.bottom)).toBeLessThan(25);
    expect(box.left).toBeGreaterThanOrEqual(slot.left - 10);
    expect(box.right).toBeLessThanOrEqual(slot.right + 10);
    expect(Math.abs((box.left + box.right - slot.left - slot.right) / 2)).toBeLessThan(25);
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
      const { bottom, top } = boxOf(face);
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

  const clip = await page.getByRole('heading', { level: 1, name: NAME }).boundingBox();
  if (!clip) throw new TypeError('The page shows no name');
  const withName = await page.screenshot({ clip });
  const withoutName = await page.screenshot({ clip, style: 'h1 { visibility: hidden !important }' });
  expect(withName.equals(withoutName)).toBe(false);
});

test('leaves the room of a phone to a timeline, then comes back', async ({ page }) => {
  await openPage(page, 390, 844);
  await askAndWait(page, LONG_QUESTION);
  await expectActivity(page, 'reading');

  const isCells = ({ isCells: isDrawn }: { isCells: boolean }) => isDrawn;
  expect((await readImage(page)).filter(isCells)).toStrictEqual([]);

  await askAndWait(page, SHORT_QUESTION);
  await expectActivity(page, 'idle');

  const { bottom, top } = boxOf((await readImage(page)).filter(isCells));
  const slot = await slotBox(page);
  expect(Math.abs(top - slot.top)).toBeLessThan(25);
  expect(Math.abs(bottom - slot.bottom)).toBeLessThan(25);
});
