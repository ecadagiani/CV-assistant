/** An event, played against the real client: its card, its detail and the viewer of its captures. */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import type { FakeApi } from './fakeApi.ts';

import { headSlot } from './headSlot.ts';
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

const TITLE = 'Acme Robotics';

const EVENT: TimelineEvent = {
  captures: Array.from({ length: 9 }, (_, index) => `http://pictures.test/${String(index + 1)}.svg`),
  end: '2021-03-01T00:00:00.000Z',
  id: 'acme',
  projectLink: 'https://www.acme.test/robots',
  skills: [
    { icon: '', id: 'react', name: 'React', text: 'The dashboard of the robots.', usageRatio: 0.7 },
    { icon: '', id: 'rust', name: 'Rust', usageRatio: 0.3 },
    { icon: '', id: 'figma', name: 'Figma' },
  ],
  start: '2020-01-01T00:00:00.000Z',
  text: Array.from({ length: 6 }, (_, index) =>
    `Part ${String(index + 1)}: the robots that count screws. `.repeat(6),
  ).join('\n\n'),
  timelinePosition: 0,
  title: TITLE,
};

let api: FakeApi;

test.beforeEach(async () => {
  api = await startLayoutApi({ content: EVENT, date: DATE, id: 'event', type: 'EVENT' });
});

test.afterEach(async () => {
  await api.close();
});

const readMore = (page: Page) => page.getByRole('button', { name: `Read more: ${TITLE}` });
const detail = (page: Page) => page.getByRole('dialog', { exact: true, name: TITLE });
const viewer = (page: Page) => page.getByRole('dialog', { name: `${TITLE}, captures` });

for (const size of PAGES) {
  test(`holds in a page of ${String(size.width)} px, the card and its detail`, async ({ page }) => {
    await openAnswer(page, size);
    await expect(page.getByRole('button', { name: 'See the 9 captures' })).toBeVisible();
    await expectNothingSideways(page);

    await readMore(page).click();
    await expect(detail(page)).toBeVisible();
    const { overflow, right } = await detail(page).evaluate((dialog) => ({
      overflow: Math.max(
        ...[dialog, ...dialog.querySelectorAll('div')].map((part) => part.scrollWidth - part.clientWidth),
      ),
      right: dialog.getBoundingClientRect().right,
    }));
    expect(overflow).toBeLessThanOrEqual(0);
    expect(right).toBeLessThanOrEqual(size.width);
  });
}

test('cuts its text after five lines', async ({ page }) => {
  await openAnswer(page, DESKTOP);
  const nbLines = await page.getByText('Part 1').evaluate((text) => {
    const { height, lineHeight } = getComputedStyle(text);
    return parseFloat(height) / parseFloat(lineHeight);
  });
  expect(nbLines).toBeCloseTo(5, 1);
});

test('closes with the button, Escape or a press outside, and gives the focus back each time', async ({ page }) => {
  await openAnswer(page, DESKTOP);
  const closings = [
    () => detail(page).getByRole('button', { name: 'Close' }).click(),
    () => page.keyboard.press('Escape'),
    () => page.mouse.click(8, 450),
  ];
  for (const close of closings) {
    // a mouse gives the focus to a button in every browser but Safari
    await readMore(page).click();
    await expect(detail(page)).toBeVisible();
    await close();
    await expectNoDialog(page);
    await expect(readMore(page)).toBeFocused();
  }
});

test('stays open when a press starts inside and ends outside, as when the visitor selects its text', async ({
  page,
}) => {
  await openAnswer(page, DESKTOP);
  await readMore(page).click();
  const box = await detail(page).getByText('Part 1').boundingBox();
  if (!box) throw new TypeError('The text has no box');

  await page.mouse.move(box.x + 40, box.y + 10);
  await page.mouse.down();
  await page.mouse.move(8, box.y + 40, { steps: 4 });
  await page.mouse.up();
  await expect(detail(page)).toBeVisible();
});

test('opens from anywhere on the card', async ({ page }) => {
  await openAnswer(page, DESKTOP);
  await page.getByRole('heading', { name: TITLE }).click();
  await expect(detail(page)).toBeVisible();

  await page.keyboard.press('Escape');
  await expectNoDialog(page);
  await expect(readMore(page)).toBeFocused();
});

test('goes from the first to the last capture in the viewer, and stops there', async ({ page }) => {
  await openAnswer(page, PHONE);
  const first = page.getByRole('button', { name: 'Enlarge capture 1 of 9' });
  await first.click();
  await expect(viewer(page).getByText('1/9')).toBeVisible();

  for (let position = 2; position <= 9; position += 1) {
    await page.keyboard.press('ArrowRight');
    await expect(viewer(page).getByText(`${String(position)}/9`)).toBeVisible();
  }
  await page.keyboard.press('ArrowRight');
  await expect(viewer(page).getByText('9/9')).toBeVisible();

  await page.keyboard.press('Escape');
  await expectNoDialog(page);
  await expect(first).toBeFocused();
});

for (const size of [PHONE, DESKTOP]) {
  test(`fills a window of ${String(size.width)} px with the viewer opened from the detail, then comes back to it`, async ({
    page,
  }) => {
    await openAnswer(page, size);
    await page.getByRole('button', { name: 'See the 9 captures' }).click();
    const capture = detail(page).getByRole('button', { name: 'Enlarge capture 9 of 9' });
    await capture.click();
    await expect(viewer(page).getByText('9/9')).toBeVisible();

    await expect.poll(() => viewer(page).boundingBox()).toStrictEqual({ ...size, x: 0, y: 0 });

    // Escape closes the viewer alone
    await page.keyboard.press('Escape');
    await expect(viewer(page)).toHaveCount(0);
    await expect(detail(page)).toBeVisible();
    await expect(capture).toBeFocused();
    await page.keyboard.press('Escape');
    await expectNoDialog(page);
    await expect(page.getByRole('button', { name: 'See the 9 captures' })).toBeFocused();
  });
}

test('unfolds what a skill was used for', async ({ page }) => {
  await openAnswer(page, DESKTOP);
  await readMore(page).click();
  const text = detail(page).getByText('The dashboard of the robots.');
  await expect(text).toBeHidden();

  await detail(page).getByText('React', { exact: true }).click();
  await expect(text).toBeVisible();
});

test('folds the head to leave the page to the event, on a phone', async ({ page }) => {
  await openAnswer(page, { height: 844, width: 390 });
  await expect(readMore(page)).toBeVisible();
  await expect(headSlot(page)).toHaveCount(0);
});
