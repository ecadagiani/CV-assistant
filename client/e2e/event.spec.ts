/** An event of the career: its card, its detail in a dialog, and the viewer of its screenshots. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import { DATE } from '../test/helpers/textMessages.ts';
import { boxOf, expectNoDialog } from './helpers/chatPage.ts';
import { headSlot } from './helpers/headSlot.ts';
import { DESKTOP, openAnswer, PAGE_SIZES, SMALL_PHONE, startOneAnswerApi } from './helpers/oneAnswerApi.ts';
import { expectNoSidewaysScroll } from './helpers/scroll.ts';
import { testWith } from './helpers/test.ts';

const TITLE = 'Acme Robotics';

const EVENT: TimelineEvent = {
  captures: Array.from({ length: 9 }, (_, index) => `http://pictures.test/${String(index + 1)}.svg`),
  end: '2021-03-01T00:00:00.000Z',
  id: 'acme',
  projectLink: 'https://www.acme.test/robots',
  skills: [
    { id: 'react', name: 'React', text: 'The dashboard of the robots.', usageRatio: 0.7 },
    { id: 'rust', name: 'Rust', usageRatio: 0.3 },
    { id: 'figma', name: 'Figma' },
  ],
  start: '2020-01-01T00:00:00.000Z',
  text: Array.from({ length: 6 }, (_, index) =>
    `Part ${String(index + 1)}: the robots that count screws. `.repeat(6),
  ).join('\n\n'),
  title: TITLE,
};

const test = testWith(() => startOneAnswerApi({ content: EVENT, date: DATE, id: 'event', type: 'EVENT' }));

const readMore = (page: Page) => page.getByRole('button', { name: `Read more: ${TITLE}` });
const detail = (page: Page) => page.getByRole('dialog', { exact: true, name: TITLE });
const viewer = (page: Page) => page.getByRole('dialog', { name: `${TITLE}, screenshots` });

for (const size of PAGE_SIZES) {
  test(`fits the card and its detail in a page of ${String(size.width)} px`, async ({ page }) => {
    await openAnswer(page, size);
    await expect(page.getByRole('button', { name: 'See the 9 screenshots' })).toBeVisible();
    await expectNoSidewaysScroll(page);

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

test('cuts the text of the card after five lines', async ({ page }) => {
  await openAnswer(page, DESKTOP);

  const lineCount = await page.getByText('Part 1').evaluate((text) => {
    const { height, lineHeight } = getComputedStyle(text);
    return parseFloat(height) / parseFloat(lineHeight);
  });
  expect(lineCount).toBeCloseTo(5, 1);
});

test('closes the detail with its button, Escape or a click outside, and gives the focus back each time', async ({
  page,
}) => {
  await openAnswer(page, DESKTOP);
  const closings = [
    () => detail(page).getByRole('button', { name: 'Close' }).click(),
    () => page.keyboard.press('Escape'),
    () => page.mouse.click(8, 450),
  ];

  for (const close of closings) {
    await readMore(page).click(); // in Safari, a click does not focus the button: the page must do it
    await expect(detail(page)).toBeVisible();
    await close();
    await expectNoDialog(page);
    await expect(readMore(page)).toBeFocused();
  }
});

test('keeps the detail open when a drag starts inside and ends outside, as when the visitor selects its text', async ({
  page,
}) => {
  await openAnswer(page, DESKTOP);
  await readMore(page).click();
  const { x, y } = await boxOf(detail(page).getByText('Part 1'));

  await page.mouse.move(x + 40, y + 10);
  await page.mouse.down();
  await page.mouse.move(8, y + 40, { steps: 4 });
  await page.mouse.up();

  await expect(detail(page)).toBeVisible();
});

test('opens the detail from anywhere on the card', async ({ page }) => {
  await openAnswer(page, DESKTOP);

  await page.getByRole('heading', { name: TITLE }).click();
  await expect(detail(page)).toBeVisible();

  await page.keyboard.press('Escape');
  await expectNoDialog(page);
  await expect(readMore(page)).toBeFocused();
});

test('goes from the first to the last screenshot in the viewer, and stops there', async ({ page }) => {
  await openAnswer(page, SMALL_PHONE);
  const first = page.getByRole('button', { name: 'Enlarge screenshot 1 of 9' });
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

for (const size of [SMALL_PHONE, DESKTOP]) {
  test(`opens the viewer over the detail, in the whole window at ${String(size.width)} px, then comes back to it`, async ({
    page,
  }) => {
    await openAnswer(page, size);
    await page.getByRole('button', { name: 'See the 9 screenshots' }).click();
    const lastThumbnail = detail(page).getByRole('button', { name: 'Enlarge screenshot 9 of 9' });
    await lastThumbnail.click();
    await expect(viewer(page).getByText('9/9')).toBeVisible();

    await expect.poll(() => viewer(page).boundingBox()).toStrictEqual({ ...size, x: 0, y: 0 });

    // Escape closes one dialog at a time
    await page.keyboard.press('Escape');
    await expect(viewer(page)).toHaveCount(0);
    await expect(detail(page)).toBeVisible();
    await expect(lastThumbnail).toBeFocused();

    await page.keyboard.press('Escape');
    await expectNoDialog(page);
    await expect(page.getByRole('button', { name: 'See the 9 screenshots' })).toBeFocused();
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

test('hides the head on a phone, to leave the page to the event', async ({ page }) => {
  await openAnswer(page, { height: 844, width: 390 });

  await expect(readMore(page)).toBeVisible();
  await expect(headSlot(page)).toHaveCount(0);
});
