/** The deck of skills under a mouse and under fingers, played against the real client. */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

import { card, deck, expectFront, middleOf, skill, startDeckApi } from './deck.ts';
import { DESKTOP, openAnswer, PHONE } from './layoutApi.ts';
import { scrollTop } from './scroll.ts';

let api: FakeApi;

test.beforeEach(async () => {
  api = await startDeckApi();
});

test.afterEach(async () => {
  await api.close();
});

/** Pulls the front card sideways with the mouse, from the middle of a skill. */
async function drag(page: Page, name: RegExp, across: number) {
  const { x, y } = await middleOf(page, name);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + across, y + 4, { steps: 6 });
  await page.mouse.up();
}

test('turns the front card when it is pulled far enough, without pressing the skill under the mouse', async ({
  page,
}) => {
  await openAnswer(page, DESKTOP);
  await expectFront(page, 'Cooking');

  await drag(page, /^Bread,/, -40);
  await expectFront(page, 'Cooking');
  await expect(skill(page, /^Bread,/)).toHaveAttribute('aria-pressed', 'false');

  await drag(page, /^Bread,/, -90);
  await expectFront(page, 'Wine');
  await drag(page, /^Wine,/, 90);
  await expectFront(page, 'Cooking');
  await expect(skill(page, /^Bread,/)).toHaveAttribute('aria-pressed', 'false');

  // the next press is a press again
  await skill(page, /^Bread,/).click();
  await expect(skill(page, /^Sourdough,/)).toHaveAttribute('aria-pressed', 'true');
});

test('takes a card pulled too little back to its place with a movement, even the one that has just come', async ({
  page,
}) => {
  await openAnswer(page, DESKTOP);
  await deck(page).getByRole('button', { name: 'Previous card: Garden' }).click();
  await expectFront(page, 'Garden');
  const garden = card(page, 'Garden');
  await expect.poll(() => garden.evaluate((element) => element.getAnimations().length)).toBe(0);
  await garden.evaluate((element) => {
    element.addEventListener('transitionend', () => {
      element.dataset['hasMoved'] = 'true';
    });
  });

  await drag(page, /^Garden,/, -40);
  await expect(garden).toHaveAttribute('data-has-moved', 'true');
  await expectFront(page, 'Garden');
});

test('forgets a press that the mouse ends outside the deck', async ({ page }) => {
  await openAnswer(page, DESKTOP);
  await expectFront(page, 'Cooking');
  const box = await card(page, 'Cooking').boundingBox();
  if (!box) throw new TypeError('The card has no box');
  const [x, bottom] = [box.x + 60, box.y + box.height];

  await page.mouse.move(x, bottom - 6);
  await page.mouse.down();
  await page.mouse.move(x + 2, bottom + 30, { steps: 3 });
  await page.mouse.up();
  await page.mouse.move(x + 40, bottom - 60, { steps: 6 });
  await page.mouse.move(x + 100, bottom - 60, { steps: 6 });
  expect((await card(page, 'Cooking').boundingBox())?.x).toBe(box.x);

  await skill(page, /^Bread,/).click();
  await expect(skill(page, /^Sourdough,/)).toHaveAttribute('aria-pressed', 'true');
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true });

  test('turns the card under a finger that goes sideways, and scrolls the page under one that goes down', async ({
    browserName,
    page,
  }) => {
    test.skip(browserName !== 'chromium', 'Playwright moves a finger only in Chromium');
    await openAnswer(page, PHONE);
    await expectFront(page, 'Cooking');
    const session = await page.context().newCDPSession(page);
    const slide = async (across: number, down: number) => {
      const { x, y } = await middleOf(page, /^Bread,/);
      const at = (part: number) => [{ x: x + across * part, y: y + down * part }];
      await session.send('Input.dispatchTouchEvent', { touchPoints: at(0), type: 'touchStart' });
      for (const part of [0.2, 0.4, 0.6, 0.8, 1])
        await session.send('Input.dispatchTouchEvent', { touchPoints: at(part), type: 'touchMove' });
      await session.send('Input.dispatchTouchEvent', { touchPoints: [], type: 'touchEnd' });
    };

    const top = await scrollTop(page);
    await slide(20, 120);
    await expect.poll(() => scrollTop(page)).toBeLessThan(top - 50);
    await expectFront(page, 'Cooking');

    await slide(-80, 10);
    await expectFront(page, 'Wine');
  });
});

test.describe('on a phone that zooms', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Playwright moves two fingers only in Chromium');
  test.use({ hasTouch: true, isMobile: true });

  test('zooms the page under two fingers on the deck, then moves it under one, without turning the card', async ({
    page,
  }) => {
    await openAnswer(page, { height: 844, width: 390 });
    await expectFront(page, 'Cooking');
    const session = await page.context().newCDPSession(page);
    const { x, y } = await middleOf(page, /^Knives,/);
    const touch = (type: 'touchEnd' | 'touchMove' | 'touchStart', ...places: number[]) =>
      session.send('Input.dispatchTouchEvent', { touchPoints: places.map((place, id) => ({ id, x: place, y })), type });
    const scale = () => page.evaluate(() => window.visualViewport?.scale);
    const left = () => page.evaluate(() => window.visualViewport?.offsetLeft ?? NaN);

    await touch('touchStart', x - 40);
    await touch('touchStart', x - 40, x + 40);
    for (const spread of [60, 80, 100]) await touch('touchMove', x - spread, x + spread);
    await touch('touchEnd');
    await expect.poll(scale).toBeGreaterThan(1.3);
    await expectFront(page, 'Cooking');

    // far enough to turn a card of a page that is not zoomed
    const start = await left();
    await touch('touchStart', x);
    for (const across of [40, 80, 120, 160]) await touch('touchMove', x - across);
    await touch('touchEnd');
    await expect.poll(left).toBeGreaterThan(start + 40);
    await expectFront(page, 'Cooking');
  });
});
