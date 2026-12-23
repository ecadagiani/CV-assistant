/** What the visitor sees first, played against the real client: the welcome, the head and the replies. */
import { expect, test } from '@playwright/test';
import { setTimeout as delay } from 'node:timers/promises';

import type { FakeApi } from './fakeApi.ts';

import { chat, chatInput, reply } from './chatPage.ts';
import { expectTextBesideHead, headSlot } from './headSlot.ts';
import { GREETING, JOB, NAME, openPage, startPageApi } from './pageApi.ts';
import { scrollTop } from './scroll.ts';

let api: FakeApi;

test.beforeEach(async () => {
  api = await startPageApi();
});

test.afterEach(async () => {
  await api.close();
});

test('shows the whole welcome on a small phone, under the head', async ({ page }) => {
  await openPage(page, 375, 553);

  for (const part of [
    chat(page).getByText(JOB),
    chat(page).getByText(GREETING),
    reply(page, 'Skills'),
    chatInput(page),
  ])
    await expect(part).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('heading', { level: 1, name: NAME })).toBeInViewport({ ratio: 1 });
  expect((await headSlot(page).boundingBox())?.height).toBeGreaterThanOrEqual(116);
});

test('starts the welcome by the name where it does not fit', async ({ page }) => {
  await openPage(page, 320, 568);

  await expect(page.getByRole('heading', { level: 1, name: NAME })).toBeInViewport({ ratio: 1 });
  expect(await scrollTop(page)).toBe(0);
});

for (const [width, height, isSide] of [
  [1440, 900, true],
  [1024, 1200, false],
] as const) {
  test(`cuts no line at ${String(width)} × ${String(height)} for a visitor who doubles the font size of the browser`, async ({
    browserName,
    page,
  }) => {
    test.skip(browserName !== 'chromium', 'Playwright changes the font size of the browser only in Chromium');
    const session = await page.context().newCDPSession(page);
    await session.send('Page.setFontSizes', { fontSizes: { standard: 32 } });

    await openPage(page, width, height);

    await expect(page.locator('html')).toHaveCSS('font-size', '32px');
    await expectTextBesideHead(page, width);
    // the head stands beside the text, or above it
    const isHeadBeside = await page.locator('#head-slot').isVisible();
    expect(isHeadBeside).toBe(isSide);
    await expect(page.getByRole('heading', { level: 1, name: NAME })).toBeInViewport({ ratio: 1 });
    await expect(chatInput(page)).toBeInViewport({ ratio: 1 });
    // the welcome is longer than the page: its end is one scroll away
    const lastLine = chat(page).getByRole('link', { name: 'Terms' });
    await lastLine.scrollIntoViewIfNeeded();
    await expect(lastLine).toBeInViewport({ ratio: 1 });
  });
}

for (const [width, height] of [
  [1440, 900],
  [375, 667],
] as const) {
  test(`moves nothing at ${String(width)} × ${String(height)} while the font and the server are late`, async ({
    browserName,
    page,
  }) => {
    test.skip(browserName !== 'chromium', 'Only Chromium measures the layout shifts');
    await page.addInitScript(() => {
      const shifts: number[] = [];
      Object.assign(window, { shifts });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) shifts.push((entry as { value: number } & PerformanceEntry).value);
      }).observe({ buffered: true, type: 'layout-shift' });
    });
    await page.route('**/*.woff2', async (route) => {
      await delay(2000);
      await route.continue();
    });
    await page.route('**/api/start', async (route) => {
      await delay(3000);
      await route.continue();
    });

    await openPage(page, width, height);
    await page.waitForTimeout(500);

    const shifts = await page.evaluate(() => (window as unknown as { shifts: number[] }).shifts);
    const total = shifts.reduce((sum, value) => sum + value, 0);
    test.info().annotations.push({ description: String(total), type: 'layout shift' });
    expect(total).toBeLessThan(0.001);
  });
}
