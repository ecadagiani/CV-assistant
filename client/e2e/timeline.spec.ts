/** The timeline, played against the real client: a fictional career as dense as a real one, on every size of page. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import { DENSE_TIMELINE, DENSE_TIMELINE_NOW } from '../test/helpers/denseTimeline.ts';
import { DATE } from '../test/helpers/textMessages.ts';
import { pressTab } from './helpers/chatPage.ts';
import {
  DESKTOP,
  expectNoDialog,
  expectNothingSideways,
  openAnswer,
  PAGES,
  PHONE,
  startLayoutApi,
} from './helpers/layoutApi.ts';
import { testWith } from './helpers/testWith.ts';

const startTimelineApi = (events: TimelineEvent[]) =>
  startLayoutApi({ content: { events }, date: DATE, id: 'timeline', type: 'TIMELINE' });

const test = testWith(() => startTimelineApi(DENSE_TIMELINE));

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(DENSE_TIMELINE_NOW);
});

const timeline = (page: Page) => page.getByRole('region', { name: 'Career, most recent first' });
/** The cards of the periods and the lists of the short steps. */
const items = (page: Page) => timeline(page).locator('[data-id]');

/** Where the items and their lines are, from the top of the drawing, once they stop moving. */
async function measure(page: Page) {
  await expect(items(page).first()).toBeVisible();
  return timeline(page).evaluate((section) => {
    const drawing = section.querySelector('svg')?.getBoundingClientRect() ?? new DOMRect();
    const boxes = [...section.querySelectorAll('[data-id]')].map((item) => {
      const { bottom, left, right, top } = item.getBoundingClientRect();
      const date = item.querySelector('[data-date]');
      const line = date ? parseFloat(getComputedStyle(date).lineHeight) : NaN;
      const dateY = (date?.getBoundingClientRect().top ?? NaN) + line / 2 - drawing.top;
      return { bottom: bottom - drawing.top, dateY, left, right, top: top - drawing.top };
    });
    const lines = [...section.querySelectorAll('path')].map((path) => {
      const end = path.getPointAtLength(path.getTotalLength());
      return { endX: end.x + drawing.left, endY: end.y };
    });
    return { boxes, height: drawing.height, lines };
  });
}

/** Items apart from each other, inside the page, each one at the end of its line. */
async function expectItemsInPlace(page: Page, width: number) {
  // the items are measured again after a change of size: a first reading can come too early
  await expect(async () => {
    const { boxes, height, lines } = await measure(page);
    expect(boxes).toHaveLength(20);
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
  test(`keeps the items apart and at the end of their lines on a page of ${String(size.width)} px`, async ({
    page,
  }) => {
    await openAnswer(page, size);
    await expectItemsInPlace(page, size.width);
  });
}

test('places the items again when the page changes its size', async ({ page }) => {
  await openAnswer(page, DESKTOP);
  await expectItemsInPlace(page, 1440);
  const { height } = await measure(page);

  await page.setViewportSize(PHONE);
  await expectItemsInPlace(page, 320);
  expect((await measure(page)).height).toBeGreaterThan(height);
});

/** Without this step, a card and a list change places between a phone and a wide page. */
const testOrder = testWith(() => startTimelineApi(DENSE_TIMELINE.filter(({ id }) => id !== 'latin')));

testOrder('keeps a detail over the page when a new size changes the order of the items', async ({ page }) => {
  const title = 'A bonsai for the town hall';
  /** Of the list that goes down: React takes this one out of the page and puts it back, and leaves the card where it is. */
  const position = () =>
    items(page).evaluateAll((all, text) => all.findIndex((item) => item.textContent.includes(text)), title);
  await page.clock.setFixedTime(DENSE_TIMELINE_NOW);
  await openAnswer(page, PHONE);
  const opener = page.getByRole('button', { name: title });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: title });
  await expect(dialog).toBeVisible();
  const before = await position();

  await page.setViewportSize(DESKTOP);
  await expect.poll(position).toBe(before + 1);
  expect(await dialog.evaluate((element) => element.matches(':modal'))).toBe(true);
  await expect(dialog).toBeInViewport({ ratio: 1 });

  await page.keyboard.press('Escape');
  await expectNoDialog(page);
  await expect(opener).toBeFocused();
});

/** How many squares step back behind those of the card that the visitor is on. */
const nbDimmed = (page: Page) =>
  timeline(page).evaluate(
    (section) =>
      [...section.querySelectorAll('[data-level]')].filter((square) => getComputedStyle(square).opacity !== '1').length,
  );

test('dims the squares of the others while a card is pointed at, until its detail closes', async ({ page }) => {
  await openAnswer(page, DESKTOP);
  const card = items(page).filter({ has: page.getByRole('heading', { name: 'A maze of yews' }) });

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

test('opens a period and a step with the keyboard, and gives the focus back', async ({ page }) => {
  await openAnswer(page, DESKTOP);
  for (const [name, title, text] of [
    ['Read more: Umbrella Botanical Garden', 'Umbrella Botanical Garden', 'ongoing, since April 2023'],
    ['Jul 2022 The oldest oak, measured again', 'The oldest oak, measured again', 'July 2022'],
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

test('goes through every period and step with the keyboard, from the top', async ({ page }) => {
  await openAnswer(page, DESKTOP);
  await expectItemsInPlace(page, 1440);
  const [first, ...others] = await timeline(page).getByRole('button').all();
  expect(others).toHaveLength(32);

  await first?.focus();
  for (const button of others) {
    await pressTab(page);
    await expect(button).toBeFocused();
  }
});

/** What the squares of each number of events look like: the same for all of them, and unlike the others. */
async function looksOfLevels(page: Page, property: 'backgroundColor' | 'backgroundImage') {
  await openAnswer(page, DESKTOP);
  await expect(items(page).first()).toBeVisible();
  const looks = await timeline(page)
    .locator('[data-level]')
    .evaluateAll(
      (squares, name) => squares.map((square) => [square.getAttribute('data-level'), getComputedStyle(square)[name]]),
      property,
    );
  const lookOf = new Map(looks.map(([level, look]) => [level, look]));

  expect([...lookOf.keys()].sort()).toStrictEqual(['0', '1', '2', '3', 'now']);
  expect(new Set(lookOf.values()).size).toBe(5);
  expect(looks.filter(([level, look]) => lookOf.get(level) !== look)).toStrictEqual([]);
  return lookOf;
}

test('gives a month a darker shade for each of its events', async ({ page }) => {
  const looks = await looksOfLevels(page, 'backgroundColor');
  // the red of color(srgb 0.79 0.79 0.8), and the darkest shade, --ink-1, which is an rgb()
  const [none = NaN, one = NaN, two = NaN] = ['0', '1', '2'].map((level) =>
    Number(/srgb ([\d.]+)/.exec(looks.get(level) ?? '')?.[1]),
  );
  expect(none).toBeGreaterThan(one);
  expect(one).toBeGreaterThan(two);
  expect(looks.get('3')).toBe('rgb(17, 17, 17)');
});

test('cuts the text of a card after two lines, which keeps the cards near their months', async ({ page }) => {
  await openAnswer(page, DESKTOP);
  await expect(items(page).first()).toBeVisible();
  const nbLines = await timeline(page)
    .locator('article h3 + p')
    .evaluateAll((texts) => texts.map((text) => text.clientHeight / parseFloat(getComputedStyle(text).lineHeight)));

  expect(nbLines).toHaveLength(16);
  expect(new Set(nbLines)).toStrictEqual(new Set([2]));
});

test.describe('in the colors of the visitor', () => {
  test.use({ contextOptions: { forcedColors: 'active' } });
  test.skip(({ browserName }) => browserName === 'webkit', 'WebKit has no forced colors');

  test('fills a month up with its number of events', async ({ page }) => {
    const looks = await looksOfLevels(page, 'backgroundImage');
    const heights = ['0', '1', '2', '3'].map((level) => /[\d.]+%/.exec(looks.get(level) ?? '')?.[0]);
    expect(heights).toStrictEqual(['0%', '33%', '67%', '100%']);
  });
});
