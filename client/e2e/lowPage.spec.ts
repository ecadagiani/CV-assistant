/** The input and the contact form in a window that a keyboard makes low. */
import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { ask, boxOf, chat, chatInput, reply, sendButton } from './chatPage.ts';
import { slideFinger } from './finger.ts';
import { openPage, pretendTouchScreen, startFormApi } from './formApi.ts';
import { restingPlaceOf } from './scroll.ts';
import { testWith } from './testWith.ts';

const PHONE = { height: 844, width: 390 };
const LANDSCAPE = { height: 402, width: 874 };
const NINE_LINES = Array.from({ length: 9 }, (_, line) => `Line ${String(line)}`).join('\n');

const test = testWith(startFormApi);

test.beforeEach(async ({ page }) => {
  await pretendTouchScreen(page);
});

/** Presses a field, then opens the keyboard: it leaves this height to the page. */
async function openKeyboard(page: Page, field: Locator, height: number) {
  await field.click();
  await page.setViewportSize({ height, width: page.viewportSize()?.width ?? 0 });
  await expect(page.locator('html')).toHaveAttribute('data-keyboard');
}

test('stands whole in the 50 px that a phone in landscape leaves above its keyboard', async ({ page }) => {
  await page.setViewportSize(LANDSCAPE);
  await openPage(page);
  await openKeyboard(page, chatInput(page), 50);

  const bar = page.locator('form');
  const expectWhole = async () => {
    const { bottom, y } = await boxOf(bar);
    expect(y).toBeGreaterThanOrEqual(0);
    expect(bottom).toBeLessThanOrEqual(50);
    expect(50 - bottom).toBeLessThanOrEqual(2);
  };
  await expectWhole();
  for (const element of [chatInput(page), sendButton(page), page.getByRole('button', { name: 'Menu' })])
    await expect(element).toBeInViewport({ ratio: 1 });

  // a longer text scrolls inside
  await chatInput(page).fill('One\nTwo\nThree');
  await expectWhole();
});

// an iPhone turns the Shift of its screen on by itself after a sentence
test('sends with the key of a touch screen, even with Shift', async ({ api, page }) => {
  await page.setViewportSize(PHONE);
  await openPage(page);
  await openKeyboard(page, chatInput(page), 430);
  await chatInput(page).fill('Do you draw maps?');

  await page.keyboard.press('Shift+Enter');

  await expect(chatInput(page)).toHaveValue('');
  await expect.poll(() => api.userMessages.at(-1)).toMatchObject({ content: { text: 'Do you draw maps?' } });
});

// no engine here moves the page as Safari does on an iPhone: only the gestures that it reads can be checked
test('leaves nothing to scroll to a finger over the keyboard, but a text longer than its field', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await openPage(page);
  const field = chatInput(page);
  await expect(field).toHaveCSS('touch-action', 'auto');
  await openKeyboard(page, field, 430);

  await expect(page.getByRole('main')).toHaveCSS('touch-action', 'pan-x pinch-zoom');
  await expect(page.getByRole('main')).toHaveCSS('pointer-events', /^visiblePainted$/i);
  await expect(field).toHaveCSS('touch-action', 'pan-x pinch-zoom');

  await field.fill(NINE_LINES);
  await expect(field).toHaveCSS('touch-action', 'auto');
  await expect(field).toHaveCSS('pointer-events', 'auto');
  await expect(field).toHaveCSS('overscroll-behavior-y', 'contain');
});

test.describe('under a finger', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Playwright moves a finger only in Chromium');
  test.use({ hasTouch: true });

  test('scrolls over the keyboard whatever is larger than its room', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await openPage(page);
    await openKeyboard(page, chatInput(page), 256);
    /** Slides a finger down from the top of an element, which must scroll the box around it back up. */
    const expectScroll = async (box: Locator, element: Locator) => {
      const start = await restingPlaceOf(box);
      expect(start).toBeGreaterThan(10);
      const { width, x, y } = await boxOf(element);
      await slideFinger(page, { x: x + width / 2, y: y + 10 }, { across: 0, down: 60 });
      await expect.poll(() => box.evaluate(({ scrollTop }) => scrollTop)).toBeLessThan(start - 5);
    };

    await test.step('the conversation', async () => {
      await ask(page, 'Do you draw maps?');
      const answer = chat(page).getByText('An answer to');
      await expect(answer).toBeVisible();
      await expectScroll(page.locator('#message-list'), answer);
    });

    await test.step('the menu', async () => {
      await chatInput(page).fill('/');
      const menu = page.getByRole('menu');
      const item = menu.getByRole('menuitem', { name: 'Write to Eden' });
      await expect(item).toBeInViewport({ ratio: 1 });
      await expectScroll(menu.locator('..'), item);
      await item.click();
    });

    const message = page.getByRole('textbox', { name: 'Message' });
    const fields = page.getByRole('form').locator('> div', { has: message });
    await test.step('the contact form', async () => {
      await message.click();
      await expect(page.locator('html')).toHaveAttribute('data-keyboard');
      await expectScroll(fields, message);
    });

    await test.step('the contact form, from a message longer than its field that has no more to scroll', async () => {
      await message.fill(NINE_LINES);
      await message.evaluate((field) => {
        field.scrollTop = 0;
      });
      await expectScroll(fields, message);
    });
  });
});

test('keeps its last line beside its buttons when the text is longer than the field', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await openPage(page);
  await chatInput(page).click();
  for (let line = 1; line <= 9; line += 1) {
    await page.keyboard.type(`Line ${String(line)}`);
    if (line < 9) await page.keyboard.press('Shift+Enter');
  }

  const isLongerThanField = await chatInput(page).evaluate((field) => field.scrollHeight > field.clientHeight);
  expect(isLongerThanField).toBe(true);
  // Firefox scrolls to the caret a little after the key
  const hiddenBelow = () =>
    chatInput(page).evaluate((field) => field.scrollHeight - field.clientHeight - field.scrollTop);
  await expect.poll(hiddenBelow).toBeLessThanOrEqual(1);
});

for (const [name, height] of [
  ['the keyboard of a phone', 430],
  ['the keyboard of a small phone', 300],
] as const)
  test(`keeps the buttons of the contact form in sight above ${name}`, async ({ page }) => {
    await page.setViewportSize(PHONE);
    await openPage(page);
    await reply(page, 'Write to Eden').click();
    const message = page.getByRole('textbox', { name: 'Message' });
    await openKeyboard(page, message, height);
    await expect(message).toBeInViewport({ ratio: 1 });
    await message.fill('Hello\nAre you available\nin January\nor in March?');

    for (const label of ['Cancel', 'Send'])
      await expect(page.getByRole('button', { exact: true, name: label })).toBeInViewport({ ratio: 1 });
    expect((await boxOf(page.getByRole('form'))).y).toBeGreaterThanOrEqual(0);

    // the fields scroll between the title and the buttons
    const firstField = page.getByRole('textbox', { name: 'Name' });
    await firstField.focus();
    // WebKit is content with 32 px of a field: the line of text shows, not all the room around it
    await expect(firstField).toBeInViewport({ ratio: 0.8 });
  });

test('gives the room of its title to its fields above the keyboard of the smallest phones', async ({ page }) => {
  await page.setViewportSize({ height: 568, width: 320 });
  await openPage(page);
  await reply(page, 'Write to Eden').click();
  const field = page.getByRole('textbox', { name: 'Email address' });

  await openKeyboard(page, field, 256);

  await expect(page.getByRole('heading', { name: 'Write to Eden' })).toBeHidden();
  await expect(field).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('form', { name: 'Write to Eden' })).toBeVisible();
});

for (const label of ['Email address', 'Message'])
  test(`gives the page to the field "${label}" alone, for a contact form in 50 px`, async ({ page }) => {
    await page.setViewportSize(LANDSCAPE);
    await openPage(page);
    await reply(page, 'Write to Eden').click();
    const field = page.getByRole('textbox', { name: label });

    await openKeyboard(page, field, 50);
    await field.fill('sam@example.test');

    await expect(field).toBeInViewport({ ratio: 1 });
    expect((await boxOf(page.getByRole('form'))).bottom).toBeLessThanOrEqual(50);
  });
