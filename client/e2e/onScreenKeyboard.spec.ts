/** The input and the contact form above the keyboard of a phone, which leaves them little height. */
import type { Locator } from '@playwright/test';

import { expect } from '@playwright/test';

import {
  ask,
  boxOf,
  button,
  chat,
  chatInput,
  chatScroller,
  contactForm,
  menuButton,
  openPageAt,
  sendButton,
  suggestedReply,
} from './helpers/chatPage.ts';
import { startFormApi } from './helpers/formApi.ts';
import { waitForScrollEndOf } from './helpers/scroll.ts';
import { testWith } from './helpers/test.ts';
import { openKeyboard, pretendTouchScreen, slideFinger } from './helpers/touchScreen.ts';

const PHONE = { height: 844, width: 390 };
const LANDSCAPE = { height: 402, width: 874 };
const NINE_LINES = Array.from({ length: 9 }, (_, line) => `Line ${String(line)}`).join('\n');

const test = testWith(startFormApi);

test.beforeEach(async ({ page }) => {
  await pretendTouchScreen(page);
});

test('fits the whole input in the 50 px that a phone in landscape leaves above its keyboard', async ({ page }) => {
  await openPageAt(page, LANDSCAPE.width, LANDSCAPE.height);
  await openKeyboard(page, chatInput(page), 50);

  const bar = page.locator('form');
  const expectWhole = async () => {
    const { bottom, y } = await boxOf(bar);
    expect(y).toBeGreaterThanOrEqual(0);
    expect(bottom).toBeLessThanOrEqual(50);
    expect(50 - bottom).toBeLessThanOrEqual(2);
  };
  await expectWhole();
  for (const element of [chatInput(page), sendButton(page), menuButton(page)])
    await expect(element).toBeInViewport({ ratio: 1 });

  // a longer text scrolls inside the input
  await chatInput(page).fill('One\nTwo\nThree');
  await expectWhole();
});

test('sends with the Enter key of a touch screen, even with Shift', async ({ api, page }) => {
  await openPageAt(page, PHONE.width, PHONE.height);
  await openKeyboard(page, chatInput(page), 430);
  await chatInput(page).fill('Do you draw maps?');

  await page.keyboard.press('Shift+Enter'); // an iPhone turns Shift on by itself after a sentence

  await expect(chatInput(page)).toHaveValue('');
  await expect.poll(() => api.userMessages.at(-1)).toMatchObject({ content: { text: 'Do you draw maps?' } });
});

// None of these engines scrolls the page the way iOS Safari does, so this only checks which gestures it may read.
test('lets a finger scroll nothing above the keyboard, except a text longer than its field', async ({ page }) => {
  await openPageAt(page, PHONE.width, PHONE.height);
  const field = chatInput(page);
  await expect(field).toHaveCSS('touch-action', 'auto');

  await openKeyboard(page, field, 430);
  await expect(page.getByRole('main')).toHaveCSS('touch-action', 'pan-x pinch-zoom');
  // makes Safari apply the new touch-action to the texts: noPageDrag.ts says why
  await expect(page.getByRole('main')).toHaveCSS('pointer-events', /^visiblePainted$/i);
  await expect(field).toHaveCSS('touch-action', 'pan-x pinch-zoom');

  await field.fill(NINE_LINES);
  await expect(field).toHaveCSS('touch-action', 'auto');
  await expect(field).toHaveCSS('pointer-events', 'auto');
  await expect(field).toHaveCSS('overscroll-behavior-y', 'contain');

  await field.fill('/');
  await field.fill('/zzz');
  await expect(page.getByText('No command with this name')).toHaveCSS('touch-action', 'pan-x pinch-zoom');
});

test.describe('under a finger', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'Playwright moves a finger only in Chromium');
  test.use({ hasTouch: true });

  test('scrolls whatever is too tall for the page above the keyboard', async ({ page }) => {
    await openPageAt(page, PHONE.width, PHONE.height);
    await openKeyboard(page, chatInput(page), 256);
    /** Checks that a finger that slides down from the top of an element scrolls the box around it back up. */
    const expectScroll = async (box: Locator, element: Locator) => {
      const start = await waitForScrollEndOf(box);
      expect(start).toBeGreaterThan(10);
      const { width, x, y } = await boxOf(element);
      await slideFinger(page, { x: x + width / 2, y: y + 10 }, { across: 0, down: 60 });
      await expect.poll(() => box.evaluate(({ scrollTop }) => scrollTop)).toBeLessThan(start - 5);
      await waitForScrollEndOf(box);
    };

    await test.step('the conversation', async () => {
      await ask(page, 'Do you draw maps?');
      const answer = chat(page).getByText('An answer to');
      await expect(answer).toBeVisible();
      await expectScroll(chatScroller(page), answer);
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

    await test.step('the contact form, from a long message that is already back at its start', async () => {
      await message.fill(NINE_LINES);
      await message.evaluate((field) => {
        field.scrollTop = 0;
      });
      await expectScroll(fields, message);
    });
  });
});

test('keeps the last line of a text longer than the field in view, beside the buttons', async ({ page }) => {
  await openPageAt(page, PHONE.width, PHONE.height);
  await chatInput(page).click();

  for (let line = 1; line <= 9; line += 1) {
    await page.keyboard.type(`Line ${String(line)}`);
    if (line < 9) await page.keyboard.press('Shift+Enter');
  }

  const isLongerThanField = await chatInput(page).evaluate((field) => field.scrollHeight > field.clientHeight);
  expect(isLongerThanField).toBe(true);
  // Firefox scrolls to the caret shortly after the key press
  const hiddenBelow = () =>
    chatInput(page).evaluate((field) => field.scrollHeight - field.clientHeight - field.scrollTop);
  await expect.poll(hiddenBelow).toBeLessThanOrEqual(1);
});

for (const [name, height] of [
  ['the keyboard of a phone', 430],
  ['the keyboard of a small phone', 300],
] as const)
  test(`keeps the buttons of the contact form in view above ${name}`, async ({ page }) => {
    await openPageAt(page, PHONE.width, PHONE.height);
    await suggestedReply(page, 'Write to Eden').click();
    const message = page.getByRole('textbox', { name: 'Message' });

    await openKeyboard(page, message, height);
    await expect(message).toBeInViewport({ ratio: 1 });
    await message.fill('Hello\nAre you available\nin January\nor in March?');

    for (const label of ['Cancel', 'Send']) await expect(button(page, label)).toBeInViewport({ ratio: 1 });
    expect((await boxOf(page.getByRole('form'))).y).toBeGreaterThanOrEqual(0);

    // the fields scroll between the title and the buttons
    const firstField = page.getByRole('textbox', { name: 'Name' });
    await firstField.focus();
    // WebKit stops once 32 px of a field show: its line of text, but not all the padding around it
    await expect(firstField).toBeInViewport({ ratio: 0.8 });
  });

test('hides the title of the contact form above the keyboard of the smallest phones, to leave room for its fields', async ({
  page,
}) => {
  await openPageAt(page, 320, 568);
  await suggestedReply(page, 'Write to Eden').click();
  const field = page.getByRole('textbox', { name: 'Email address' });

  await openKeyboard(page, field, 256);

  await expect(page.getByRole('heading', { name: 'Write to Eden' })).toBeHidden();
  await expect(field).toBeInViewport({ ratio: 1 });
  await expect(contactForm(page)).toBeVisible();
});

for (const label of ['Email address', 'Message'])
  test(`shows the field "${label}" alone, in full, when the contact form has only 50 px`, async ({ page }) => {
    await openPageAt(page, LANDSCAPE.width, LANDSCAPE.height);
    await suggestedReply(page, 'Write to Eden').click();
    const field = page.getByRole('textbox', { name: label });

    await openKeyboard(page, field, 50);
    await field.fill('sam@example.test');

    await expect(field).toBeInViewport({ ratio: 1 });
    expect((await boxOf(page.getByRole('form'))).bottom).toBeLessThanOrEqual(50);
  });
