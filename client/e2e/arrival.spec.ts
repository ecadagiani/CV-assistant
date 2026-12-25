/** What a visitor sees first: the welcome, with the head above or beside it, the suggested replies and the input. */
import { expect } from '@playwright/test';
import { setTimeout as delay } from 'node:timers/promises';

import {
  boxOf,
  chat,
  chatInput,
  chatScroller,
  notice,
  openPageAt,
  ownerName,
  restart,
  suggestedReply,
} from './helpers/chatPage.ts';
import { head, HEAD_WAIT } from './helpers/headPage.ts';
import { expectNoLineOverHead, headSlot, pageHeadSlot } from './helpers/headSlot.ts';
import { holdRequests } from './helpers/network.ts';
import { askForLongAnswer, GREETING, JOB, LAST_LINK, startRealisticApi } from './helpers/realisticApi.ts';
import { scrollTop, waitForSmoothScroll, wheel } from './helpers/scroll.ts';
import { testWith } from './helpers/test.ts';

const QUESTION = 'How does Alex draw a harbor?';

const test = testWith(startRealisticApi);

test('shows the whole welcome on a small phone, under the head', async ({ page }) => {
  await openPageAt(page, 375, 553);

  const welcome = [
    chat(page).getByText(JOB),
    chat(page).getByText(GREETING),
    suggestedReply(page, 'Skills'),
    chatInput(page),
  ];
  for (const part of welcome) await expect(part).toBeInViewport({ ratio: 1 });
  await expect(ownerName(page)).toBeInViewport({ ratio: 1 });
  expect((await headSlot(page).boundingBox())?.height).toBeGreaterThanOrEqual(116); // the page shows no smaller head
  await expect(head(page)).toBeVisible(HEAD_WAIT);
});

for (const [width, height, isTooLong] of [
  [320, 568, false],
  [375, 553, true],
  [844, 390, true],
] as const) {
  test(`shows the welcome from the name down at ${String(width)} × ${String(height)}, also after a restart`, async ({
    api,
    page,
  }) => {
    const expectWelcomeFromName = async () => {
      await expect(chat(page).getByText(GREETING)).toBeAttached();
      await expect(suggestedReply(page, 'Skills')).toBeVisible();
      await waitForSmoothScroll(page);
      await expect(ownerName(page)).toBeInViewport({ ratio: 1 });
      expect(await scrollTop(page)).toBe(0);
    };

    await openPageAt(page, width, height);
    // where the welcome is longer than the page, the chat could scroll to its end
    if (isTooLong) await expect(chat(page).getByRole('button', { name: LAST_LINK })).not.toBeInViewport({ ratio: 1 });
    await expectWelcomeFromName();

    await askForLongAnswer(page, api, QUESTION);
    await restart(page);
    await expectWelcomeFromName();
  });
}

for (const [width, height] of [
  [375, 553],
  [844, 390],
] as const) {
  test(`keeps the name in its place at ${String(width)} × ${String(height)} after a restart from above, before the server answers and after`, async ({
    api,
    page,
  }) => {
    await openPageAt(page, width, height);
    const place = await ownerName(page).boundingBox();
    await askForLongAnswer(page, api, QUESTION);
    await wheel(page, -200);
    const releaseStart = await holdRequests(page, '**/api/start');

    await restart(page);
    await waitForSmoothScroll(page);
    expect(await ownerName(page).boundingBox()).toStrictEqual(place);

    releaseStart();
    await expect(chat(page).getByText(GREETING)).toBeAttached();
    await waitForSmoothScroll(page);
    expect(await ownerName(page).boundingBox()).toStrictEqual(place);
  });
}

test('fades out the end of the welcome above a notice', async ({ page }) => {
  await openPageAt(page, 390, 844);

  await restart(page);

  const line = await boxOf(notice(page, 'Conversation cleared.'));
  expect(line.bottom).toBe((await boxOf(chatScroller(page))).bottom);
  // the last stop of the gradient: the text has disappeared where the notice starts
  const mask = await chatScroller(page).evaluate((list) => getComputedStyle(list).maskImage);
  expect(mask.slice(mask.lastIndexOf('calc'))).toBe(`calc(100% - ${String(line.height)}px))`);
});

for (const [width, height, isHeadBeside] of [
  [1440, 900, true],
  [1024, 1200, false],
] as const) {
  test(`cuts no line at ${String(width)} × ${String(height)} when the browser has twice the usual font size`, async ({
    browserName,
    page,
  }) => {
    test.skip(browserName !== 'chromium', 'Playwright changes the font size of the browser only in Chromium');
    const session = await page.context().newCDPSession(page);
    await session.send('Page.setFontSizes', { fontSizes: { standard: 32 } });

    await openPageAt(page, width, height);

    await expect(page.locator('html')).toHaveCSS('font-size', '32px');
    await expectNoLineOverHead(page, width);
    expect(await pageHeadSlot(page).isVisible()).toBe(isHeadBeside);
    await expect(ownerName(page)).toBeInViewport({ ratio: 1 });
    await expect(chatInput(page)).toBeInViewport({ ratio: 1 });
    // the welcome is longer than the page: a scroll shows its end
    const lastLine = chat(page).getByRole('button', { name: LAST_LINK });
    await lastLine.scrollIntoViewIfNeeded();
    await expect(lastLine).toBeInViewport({ ratio: 1 });
  });
}

for (const [width, height] of [
  [1440, 900],
  [840, 700],
  [768, 1024],
  [375, 667],
] as const) {
  test(`shifts nothing at ${String(width)} × ${String(height)} while the font and the server are late`, async ({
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

    await openPageAt(page, width, height);
    await page.waitForTimeout(500);

    const shifts = await page.evaluate(() => (window as unknown as { shifts: number[] }).shifts);
    const total = shifts.reduce((sum, value) => sum + value, 0);
    test.info().annotations.push({ description: String(total), type: 'layout shift' });
    expect(total).toBeLessThan(0.001);
  });
}

test('waits a second before it shows that the page is opening, also when the visitor asks for reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/api/start', () => undefined); // no answer, ever
  await page.addInitScript(() => {
    const times: Record<string, number> = {};
    Object.assign(window, { times });
    const watch = () => {
      const cell = document.querySelector('#messages-container i');
      if (cell) times['added'] ??= performance.now();
      if (cell && getComputedStyle(cell).visibility === 'visible') times['shown'] ??= performance.now();
      else requestAnimationFrame(watch);
    };
    watch();
  });

  await page.goto('/');

  const hiddenFor = () =>
    page.evaluate(() => {
      const { added, shown } = (window as unknown as { times: Record<string, number> }).times;
      return (shown ?? NaN) - (added ?? NaN);
    });
  await expect.poll(hiddenFor).toBeGreaterThan(900);
});
