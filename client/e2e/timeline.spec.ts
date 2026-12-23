/** The timeline, played against the real client: a fictional career as dense as a real one, on every size of page. */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

import { DENSE_TIMELINE, DENSE_TIMELINE_NOW } from '../test/helpers/denseTimeline.ts';
import {
  DATE,
  DESKTOP,
  expectNoDialog,
  expectNothingSideways,
  openAnswer,
  PAGES,
  PHONE,
  startLayoutApi,
} from './layoutApi.ts';

let api: FakeApi;

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(DENSE_TIMELINE_NOW);
  api = await startLayoutApi({ content: { events: DENSE_TIMELINE }, date: DATE, id: 'timeline', type: 'TIMELINE' });
});

test.afterEach(async () => {
  await api.close();
});

const timeline = (page: Page) => page.getByRole('region', { name: 'Career, most recent first' });
const cards = (page: Page) => timeline(page).getByRole('listitem');

/** Where the cards and their lines are, from the top of the drawing, once they stop moving. */
async function measure(page: Page) {
  await expect(cards(page).first()).toBeVisible();
  return timeline(page).evaluate((section) => {
    const drawing = section.querySelector('svg')?.getBoundingClientRect() ?? new DOMRect();
    const boxes = [...section.querySelectorAll('li')].map((card) => {
      const { bottom, left, right, top } = card.getBoundingClientRect();
      const date = card.querySelector('p');
      const line = date ? parseFloat(getComputedStyle(date).lineHeight) : NaN;
      const dateY = (date?.getBoundingClientRect().top ?? NaN) + line / 2 - drawing.top;
      return { bottom: bottom - drawing.top, dateY, left, right, top: top - drawing.top };
    });
    const lines = [...section.querySelectorAll('path')].map((path) => {
      const start = path.getPointAtLength(0);
      const end = path.getPointAtLength(path.getTotalLength());
      return { endX: end.x + drawing.left, endY: end.y, startY: start.y };
    });
    return { boxes, height: drawing.height, lines };
  });
}

/** Cards apart from each other, inside the page, each one at the end of its line. */
async function expectCardsInPlace(page: Page, width: number) {
  // the cards are measured again after a change of size: a first reading can come too early
  await expect(async () => {
    const { boxes, height, lines } = await measure(page);
    expect(boxes).toHaveLength(21);
    for (const [index, { bottom, dateY, left, right, top }] of boxes.entries()) {
      expect(top).toBeGreaterThanOrEqual((boxes[index - 1]?.bottom ?? -14) + 13.5);
      expect(right).toBeLessThanOrEqual(width);
      expect(bottom).toBeLessThanOrEqual(height + 1);
      expect(Math.abs((lines[index]?.endY ?? NaN) - dateY)).toBeLessThanOrEqual(1.5);
      expect(Math.abs((lines[index]?.endX ?? NaN) - left)).toBeLessThanOrEqual(1);
    }
  }).toPass({ timeout: 5000 });
  await expectNothingSideways(page);
}

for (const size of PAGES) {
  test(`keeps the cards apart and at the end of their lines on a page of ${String(size.width)} px`, async ({
    page,
  }) => {
    await openAnswer(page, size);
    await expectCardsInPlace(page, size.width);
  });
}

test('places the cards again when the page changes its size', async ({ page }) => {
  await openAnswer(page, DESKTOP);
  await expectCardsInPlace(page, 1440);
  const { height } = await measure(page);

  await page.setViewportSize(PHONE);
  await expectCardsInPlace(page, 320);
  expect((await measure(page)).height).toBeGreaterThan(height);
});

test('keeps the cards beside their months: no line goes down further than two cards', async ({ page }) => {
  await openAnswer(page, DESKTOP);
  await expect(cards(page).first()).toBeVisible();
  const { lines } = await measure(page);

  const detours = lines.map(({ endY, startY }) => endY - startY);
  expect(Math.min(...detours)).toBeGreaterThanOrEqual(-8);
  expect(Math.max(...detours)).toBeLessThan(160);
});

test('keeps a detail over the page when a new size changes the order of the cards', async ({ page }) => {
  const [oak, orchids] = ['The oldest oak, measured again', 'Atlas of the wild orchids, in two volumes and a map'];
  const order = () =>
    timeline(page)
      .locator('li h3')
      .evaluateAll((titles) => titles.map((title) => title.textContent));
  await openAnswer(page, PHONE);
  await page.getByRole('button', { name: oak }).click();
  const dialog = page.getByRole('dialog', { name: oak });
  await expect(dialog).toBeVisible();
  const before = await order();
  expect(before.indexOf(oak)).toBeLessThan(before.indexOf(orchids));

  await page.setViewportSize(DESKTOP);
  await expect.poll(async () => (await order()).indexOf(oak)).toBe(before.indexOf(orchids));
  expect(await dialog.evaluate((element) => element.matches(':modal'))).toBe(true);
  await expect(dialog).toBeInViewport({ ratio: 1 });

  await page.keyboard.press('Escape');
  await expectNoDialog(page);
  await expect(page.getByRole('button', { name: oak })).toBeFocused();
});

/** How many squares step back behind those of the card that the visitor is on. */
const nbDimmed = (page: Page) =>
  timeline(page).evaluate(
    (section) =>
      [...section.querySelectorAll('rect')].filter((square) => getComputedStyle(square).opacity !== '1').length,
  );

test('dims the squares of the others while a card is pointed at, until its detail closes', async ({ page }) => {
  await openAnswer(page, DESKTOP);
  const card = cards(page).filter({ has: page.getByRole('heading', { name: 'A maze of yews' }) });

  await card.hover();
  await expect.poll(() => nbDimmed(page)).toBeGreaterThan(50);
  await page.mouse.move(1200, 20);
  await expect.poll(() => nbDimmed(page)).toBe(0);

  await card.getByRole('button').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await expectNoDialog(page);
  await page.mouse.move(1200, 20);
  await expect.poll(() => nbDimmed(page)).toBe(0);
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true });

  test('dims no square once a finger has closed a detail', async ({ page }) => {
    await openAnswer(page, PHONE);
    await page.getByRole('button', { name: 'Read more: A maze of yews' }).tap();
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).tap();
    await expectNoDialog(page);

    await expect(page.getByRole('button', { name: 'Read more: A maze of yews' })).toBeFocused();
    expect(await nbDimmed(page)).toBe(0);
  });
});

test('opens an event and a group with the keyboard, and gives the focus back', async ({ page }) => {
  await openAnswer(page, DESKTOP);
  for (const [name, title, text] of [
    ['Read more: Umbrella Botanical Garden', 'Umbrella Botanical Garden', 'ongoing, since April 2023'],
    ['The oldest oak, measured again', 'The oldest oak, measured again', 'July 2022'],
    ['Read more: 8 short steps', '8 short steps', 'Rescue of the frozen cacti'],
  ] as const) {
    const opener = page.getByRole('button', { exact: true, name });
    await opener.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: title });
    await expect(dialog.getByText(text, { exact: true })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Close' })).toBeFocused();

    await page.keyboard.press('Escape');
    await expectNoDialog(page);
    await expect(opener).toBeFocused();
  }
});

test('goes through every card with the keyboard, from the top', async ({ browserName, page }) => {
  await openAnswer(page, DESKTOP);
  await expectCardsInPlace(page, 1440);
  const [first, ...others] = await cards(page).getByRole('button').all();
  expect(others).toHaveLength(20);

  await first?.focus();
  for (const button of others) {
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab'); // Safari goes to the buttons with Option
    await expect(button).toBeFocused();
  }
});
