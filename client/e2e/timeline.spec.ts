/** The timeline of a career: its layout on every size of page, the details it opens, and the shades of its months. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { expectNoDialog, pressTab } from './helpers/chatPage.ts';
import { DENSE_TIMELINE, DENSE_TIMELINE_NOW, startTimelineApi, timeline } from './helpers/denseTimeline.ts';
import { DESKTOP, openAnswer, PAGE_SIZES, SMALL_PHONE } from './helpers/oneAnswerApi.ts';
import { expectNoSidewaysScroll } from './helpers/scroll.ts';
import { testWith } from './helpers/test.ts';

const test = testWith(startTimelineApi);

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(DENSE_TIMELINE_NOW);
});

/** What is beside the squares of the months: the cards of the long events, and the lists of the short steps. */
const items = (page: Page) => timeline(page).locator('[data-id]');

/** Where the items and their brackets are, from the top of the drawing. */
async function readLayout(page: Page) {
  await expect(items(page).first()).toBeVisible();
  return timeline(page).evaluate((section) => {
    const drawing = section.querySelector('svg')?.getBoundingClientRect() ?? new DOMRect();
    const boxes = [...section.querySelectorAll('[data-id]')].map((item) => {
      const { bottom, left, right, top } = item.getBoundingClientRect();
      const date = item.querySelector('[data-date]');
      const lineHeight = date ? parseFloat(getComputedStyle(date).lineHeight) : NaN;
      const dateY = (date?.getBoundingClientRect().top ?? NaN) + lineHeight / 2 - drawing.top;
      return { bottom: bottom - drawing.top, dateY, left, right, top: top - drawing.top };
    });
    const bracketEnds = [...section.querySelectorAll('path')].map((path) => {
      const end = path.getPointAtLength(path.getTotalLength());
      return { x: end.x + drawing.left, y: end.y };
    });
    return { boxes, bracketEnds, height: drawing.height };
  });
}

/** Checks that the items are 14 px apart, inside the page, each with its date at the end of its bracket. */
async function expectItemsInPlace(page: Page, width: number) {
  // the page measures the items again after a resize: the first reading can come too early
  await expect(async () => {
    const { boxes, bracketEnds, height } = await readLayout(page);
    expect(boxes).toHaveLength(20); // 16 cards and 4 lists
    for (const [index, { bottom, dateY, left, right, top }] of boxes.entries()) {
      expect(top).toBeGreaterThanOrEqual((boxes[index - 1]?.bottom ?? -14) + 13.5);
      expect(right).toBeLessThanOrEqual(width);
      expect(bottom).toBeLessThanOrEqual(height + 1);
      expect(Math.abs((bracketEnds[index]?.y ?? NaN) - dateY)).toBeLessThanOrEqual(1.5);
      expect(Math.abs((bracketEnds[index]?.x ?? NaN) - left)).toBeLessThanOrEqual(1);
    }
  }).toPass({ timeout: 5000 });
  await expectNoSidewaysScroll(page);
}

for (const size of PAGE_SIZES) {
  test(`keeps the items apart, each at the end of its bracket, on a page of ${String(size.width)} px`, async ({
    page,
  }) => {
    await openAnswer(page, size);

    await expectItemsInPlace(page, size.width);
  });
}

test('places the items again when the page changes size', async ({ page }) => {
  await openAnswer(page, DESKTOP);
  await expectItemsInPlace(page, DESKTOP.width);
  const { height } = await readLayout(page);

  await page.setViewportSize(SMALL_PHONE);

  await expectItemsInPlace(page, SMALL_PHONE.width);
  expect((await readLayout(page)).height).toBeGreaterThan(height);
});

/** Without this step, a card and a list trade places between a phone and a wide page. */
const testReordered = testWith(() => startTimelineApi(DENSE_TIMELINE.filter(({ id }) => id !== 'latin')));

testReordered('keeps an open detail over the page when a resize changes the order of the items', async ({ page }) => {
  const title = 'A bonsai for the town hall';
  /** The rank of the list, not of the card: to swap them, React takes the list out of the page for an instant. */
  const readRank = () =>
    items(page).evaluateAll((all, text) => all.findIndex((item) => item.textContent.includes(text)), title);
  await openAnswer(page, SMALL_PHONE);
  const opener = page.getByRole('button', { name: title });
  await opener.click();
  const dialog = page.getByRole('dialog', { name: title });
  await expect(dialog).toBeVisible();
  const rank = await readRank();

  await page.setViewportSize(DESKTOP);
  await expect.poll(readRank).toBe(rank + 1);
  expect(await dialog.evaluate((element) => element.matches(':modal'))).toBe(true);
  await expect(dialog).toBeInViewport({ ratio: 1 });

  await page.keyboard.press('Escape');
  await expectNoDialog(page);
  await expect(opener).toBeFocused();
});

/** How many squares are faded, so that those of one event stand out. */
const countFaded = (page: Page) =>
  timeline(page).evaluate(
    (section) =>
      [...section.querySelectorAll('[data-level]')].filter((square) => getComputedStyle(square).opacity !== '1').length,
  );

test('fades the squares of the other events while a card is hovered, but not once its detail is closed', async ({
  page,
}) => {
  await openAnswer(page, DESKTOP);
  const card = items(page).filter({ has: page.getByRole('heading', { name: 'A maze of yews' }) });
  const moveMouseAway = () => page.mouse.move(1200, 20);

  await card.hover();
  await expect.poll(() => countFaded(page)).toBe(178); // 190 months, without the 12 of the card
  await moveMouseAway();
  await expect.poll(() => countFaded(page)).toBe(0);

  await card.getByRole('button').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await expectNoDialog(page);
  await moveMouseAway();
  await expect.poll(() => countFaded(page)).toBe(0);
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true });

  test('fades no square once a finger has closed a detail', async ({ page }) => {
    await openAnswer(page, SMALL_PHONE);
    const opener = page.getByRole('button', { name: 'Read more: A maze of yews' });

    await opener.tap();
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).tap();
    await expectNoDialog(page);

    await expect(opener).toBeFocused();
    expect(await countFaded(page)).toBe(0);
  });
});

test('opens a long event and a short step with the keyboard, and gives the focus back', async ({ page }) => {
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

test('goes through every event with the keyboard, from the top', async ({ page }) => {
  await openAnswer(page, DESKTOP);
  await expectItemsInPlace(page, DESKTOP.width);
  const [first, ...others] = await timeline(page).getByRole('button').all();
  expect(others).toHaveLength(32); // 33 events, each with its button

  await first?.focus();
  for (const button of others) {
    await pressTab(page);
    await expect(button).toBeFocused();
  }
});

/** Checks that only the months with the same number of events look the same. Gives the look of each number. */
async function expectOneLookPerLevel(page: Page, property: 'backgroundColor' | 'backgroundImage') {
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

test('makes a month darker for each of its events', async ({ page }) => {
  const lookOf = await expectOneLookPerLevel(page, 'backgroundColor');

  // the red of a color such as color(srgb 0.79 0.79 0.8). The darkest one, --ink-1, is a plain rgb()
  const [none = NaN, one = NaN, two = NaN] = ['0', '1', '2'].map((level) =>
    Number(/srgb ([\d.]+)/.exec(lookOf.get(level) ?? '')?.[1]),
  );
  expect(none).toBeGreaterThan(one);
  expect(one).toBeGreaterThan(two);
  expect(lookOf.get('3')).toBe('rgb(17, 17, 17)');
});

test('cuts the text of a card after two lines, which keeps the cards near their months', async ({ page }) => {
  await openAnswer(page, DESKTOP);
  await expect(items(page).first()).toBeVisible();

  const lineCounts = await timeline(page)
    .locator('article h3 + p')
    .evaluateAll((texts) => texts.map((text) => text.clientHeight / parseFloat(getComputedStyle(text).lineHeight)));
  expect(lineCounts).toHaveLength(16); // one per card
  expect(new Set(lineCounts)).toStrictEqual(new Set([2]));
});

test.describe('in forced colors', () => {
  test.use({ contextOptions: { forcedColors: 'active' } });
  test.skip(({ browserName }) => browserName === 'webkit', 'WebKit has no forced colors');

  test('fills the square of a month higher for each of its events', async ({ page }) => {
    const lookOf = await expectOneLookPerLevel(page, 'backgroundImage');

    const heights = ['0', '1', '2', '3'].map((level) => /[\d.]+%/.exec(lookOf.get(level) ?? '')?.[0]);
    expect(heights).toStrictEqual(['0%', '33%', '67%', '100%']);
  });
});
