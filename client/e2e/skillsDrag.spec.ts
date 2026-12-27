/** The deck of skills, whose front card a visitor drags sideways with the mouse or a finger. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { boxOf } from './helpers/chatPage.ts';
import { DESKTOP, openAnswer, SMALL_PHONE } from './helpers/oneAnswerApi.ts';
import { scrollTop, waitForScrollEnd } from './helpers/scroll.ts';
import { card, deck, expectFront, middleOf, skill, startDeckApi } from './helpers/skillDeck.ts';
import { testWith } from './helpers/test.ts';
import { slideFinger } from './helpers/touchScreen.ts';

const test = testWith(startDeckApi);

/** Drags the front card sideways with the mouse, from the middle of one of its skills. */
async function drag(page: Page, name: RegExp, across: number) {
  const { x, y } = await middleOf(page, name);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + across, y + 4, { steps: 6 });
  await page.mouse.up();
}

test('turns the front card once it is dragged far enough, without pressing the skill under the mouse', async ({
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

  // the next click picks a skill again
  await skill(page, /^Bread,/).click();
  await expect(skill(page, /^Sourdough,/)).toHaveAttribute('aria-pressed', 'true');
});

test('animates a card that was not dragged far enough back to its place, even one that has just arrived', async ({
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

test('forgets a press that is released outside the deck', async ({ page }) => {
  await openAnswer(page, DESKTOP);
  await expectFront(page, 'Cooking');
  const { bottom, x: left } = await boxOf(card(page, 'Cooking'));
  const x = left + 60;

  // pressed on the card, released under it, then back over it with no button down
  await page.mouse.move(x, bottom - 6);
  await page.mouse.down();
  await page.mouse.move(x + 2, bottom + 30, { steps: 3 });
  await page.mouse.up();
  await page.mouse.move(x + 40, bottom - 60, { steps: 6 });
  await page.mouse.move(x + 100, bottom - 60, { steps: 6 });
  expect((await boxOf(card(page, 'Cooking'))).x).toBe(left);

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
    await openAnswer(page, SMALL_PHONE);
    await expectFront(page, 'Cooking');

    const top = await scrollTop(page);
    await slideFinger(page, await middleOf(page, /^Bread,/), { across: 20, down: 120 });
    await expect.poll(() => scrollTop(page)).toBeLessThan(top - 50);
    await waitForScrollEnd(page);
    await expectFront(page, 'Cooking');

    // the scroll has left the skill behind the input
    await skill(page, /^Bread,/).scrollIntoViewIfNeeded();
    await waitForScrollEnd(page);
    await slideFinger(page, await middleOf(page, /^Bread,/), { across: -80, down: 10 });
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
    const readScale = () => page.evaluate(() => window.visualViewport?.scale);
    const readLeft = () => page.evaluate(() => window.visualViewport?.offsetLeft ?? NaN);

    await touch('touchStart', x - 40);
    await touch('touchStart', x - 40, x + 40);
    for (const spread of [60, 80, 100]) await touch('touchMove', x - spread, x + spread);
    await touch('touchEnd');
    await expect.poll(readScale).toBeGreaterThan(1.3);
    await expectFront(page, 'Cooking');

    // far enough to turn the card, if the page were not zoomed
    const left = await readLeft();
    await touch('touchStart', x);
    for (const across of [40, 80, 120, 160]) await touch('touchMove', x - across);
    await touch('touchEnd');
    await expect.poll(readLeft).toBeGreaterThan(left + 40);
    await expectFront(page, 'Cooking');
  });
});
