/** What the visitor sees first, played against the real client: the welcome, the head and the replies. */
import { expect, test } from '@playwright/test';
import { setTimeout as delay } from 'node:timers/promises';

import type { FakeApi } from './fakeApi.ts';

import { boxOf, chat, chatInput, notice, reply, restart } from './chatPage.ts';
import { head, HEAD_WAIT } from './headPage.ts';
import { expectTextBesideHead, headSlot, pageHeadSlot } from './headSlot.ts';
import { askLongQuestion, GREETING, JOB, LAST_LINK, NAME, openPage, startPageApi } from './pageApi.ts';
import { scrollTop, wheel } from './scroll.ts';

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
  await expect(head(page)).toBeVisible(HEAD_WAIT);
});

for (const [width, height, isTooLong] of [
  [320, 568, false],
  [375, 553, true],
  [844, 390, true],
] as const) {
  test(`starts the welcome by the name at ${String(width)} × ${String(height)}, also after a restart`, async ({
    page,
  }) => {
    const expectName = async () => {
      await expect(chat(page).getByText(GREETING)).toBeAttached();
      await expect(reply(page, 'Skills')).toBeVisible();
      await page.waitForTimeout(700); // the end of a scroll that would hide it
      await expect(page.getByRole('heading', { level: 1, name: NAME })).toBeInViewport({ ratio: 1 });
      expect(await scrollTop(page)).toBe(0);
    };
    await openPage(page, width, height);
    // where the welcome does not fit, the chat could scroll to its end
    if (isTooLong) await expect(chat(page).getByRole('button', { name: LAST_LINK })).not.toBeInViewport({ ratio: 1 });
    await expectName();

    await askLongQuestion(page, api, 'How does Alex draw a harbor?');
    await restart(page);
    await expectName();
  });
}

for (const [width, height] of [
  [375, 553],
  [844, 390],
] as const) {
  test(`keeps the name in its place at ${String(width)} × ${String(height)} after a restart from above, before the server answers and after`, async ({
    page,
  }) => {
    await openPage(page, width, height);
    const name = page.getByRole('heading', { level: 1, name: NAME });
    const place = await name.boundingBox();
    await askLongQuestion(page, api, 'How does Alex draw a harbor?');
    await wheel(page, -200);
    const { promise: isAnswered, resolve: answer } = Promise.withResolvers<undefined>();
    await page.route('**/api/start', async (route) => {
      await isAnswered;
      await route.continue();
    });

    await restart(page);
    await page.waitForTimeout(700); // the end of a scroll that would move it
    expect(await name.boundingBox()).toStrictEqual(place);

    answer(undefined);
    await expect(chat(page).getByText(GREETING)).toBeAttached();
    await page.waitForTimeout(700);
    expect(await name.boundingBox()).toStrictEqual(place);
  });
}

test('fades out the end of the welcome above a notice', async ({ page }) => {
  await openPage(page, 390, 844);
  await restart(page);

  const line = await boxOf(notice(page, 'Conversation cleared.'));
  const list = page.locator('#message-list');
  expect(line.bottom).toBe((await boxOf(list)).bottom);
  // the last stop of the gradient: nothing is left of the text
  const mask = await list.evaluate((element) => getComputedStyle(element).maskImage);
  expect(mask.slice(mask.lastIndexOf('calc'))).toBe(`calc(100% - ${String(line.height)}px))`);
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
    const isHeadBeside = await pageHeadSlot(page).isVisible();
    expect(isHeadBeside).toBe(isSide);
    await expect(page.getByRole('heading', { level: 1, name: NAME })).toBeInViewport({ ratio: 1 });
    await expect(chatInput(page)).toBeInViewport({ ratio: 1 });
    // the welcome is longer than the page: its end is one scroll away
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

test('waits a second before it shows that the page opens, also for a visitor who asks for reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/api/start', () => undefined); // it never answers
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

  const waited = () =>
    page.evaluate(() => {
      const { added, shown } = (window as unknown as { times: Record<string, number> }).times;
      return (shown ?? NaN) - (added ?? NaN);
    });
  await expect.poll(waited).toBeGreaterThan(900);
});
