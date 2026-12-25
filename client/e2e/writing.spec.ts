/** The input where the visitor writes: its lines, its height, and the button that sends them. */
import type { Locator } from '@playwright/test';

import { expect } from '@playwright/test';

import { boxOf, chatInput, menuButton, openPage, openPageAt, pressTab, sendButton } from './helpers/chatPage.ts';
import { startFormApi } from './helpers/formApi.ts';
import { testWith } from './helpers/test.ts';

const LINE_HEIGHT = 24;

const test = testWith(startFormApi);

const heightOf = async (element: Locator) => (await boxOf(element)).height;

test('grows up to six lines, then shrinks back to one once sent', async ({ page }) => {
  await openPage(page);
  const oneLine = await heightOf(chatInput(page));

  await chatInput(page).fill('One\nTwo\nThree');
  expect(await heightOf(chatInput(page))).toBe(oneLine + 2 * LINE_HEIGHT);
  await chatInput(page).fill('1\n2\n3\n4\n5\n6\n7\n8');
  expect(await heightOf(chatInput(page))).toBe(oneLine + 5 * LINE_HEIGHT);

  await sendButton(page).click();
  await expect(chatInput(page)).toHaveValue('');
  expect(await heightOf(chatInput(page))).toBe(oneLine);
});

for (const key of ['Control+Enter', 'Alt+Enter'])
  test(`adds a line with ${key}, which the visitor can undo`, async ({ api, page }) => {
    await openPage(page);
    await chatInput(page).pressSequentially('One two');
    for (let count = 0; count < 3; count += 1) await page.keyboard.press('ArrowLeft');

    await page.keyboard.press(key);
    await expect(chatInput(page)).toHaveValue('One \ntwo');
    await page.keyboard.type('or ');
    await expect(chatInput(page)).toHaveValue('One \nor two');
    expect(api.userMessages).toStrictEqual([]);

    // some browsers undo a word at a time, others a larger piece
    await expect(async () => {
      await page.keyboard.press('ControlOrMeta+z');
      expect(['One two', '']).toContain(await chatInput(page).inputValue());
    }).toPass({ timeout: 5000 });
  });

test('adds no line past the character limit, and keeps the text', async ({ page }) => {
  await openPage(page);
  const text = 'x'.repeat(256);
  await chatInput(page).fill(text);
  await page.keyboard.press('ArrowLeft');

  await page.keyboard.press('Control+Enter');

  await expect(chatInput(page)).toHaveValue(text);
});

test('shows the focus of the send button in the red made for its background, light or dark', async ({ page }) => {
  await openPage(page);
  await chatInput(page).fill('What does Alex do?');
  await pressTab(page);
  await expect(sendButton(page)).toBeFocused();

  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    const { outlineColor, red } = await sendButton(page).evaluate((button) => {
      const probe = document.body.appendChild(document.createElement('i'));
      probe.style.color = 'var(--signal-inverted)';
      const { color } = getComputedStyle(probe);
      probe.remove();
      return { outlineColor: getComputedStyle(button).outlineColor, red: color };
    });
    expect(outlineColor).toBe(red);
  }
});

test('leaves room for the words on a phone whose text is twice as large', async ({ page }) => {
  await openPageAt(page, 390, 844);
  await page.addStyleTag({ content: 'html { font-size: 200%; }' });

  const lettersPerLine = await chatInput(page).evaluate((field) => {
    const { fontFamily, fontSize, paddingLeft, paddingRight } = getComputedStyle(field);
    const pen = document.createElement('canvas').getContext('2d');
    if (!pen) throw new TypeError('This browser draws no text');
    pen.font = `${fontSize} ${fontFamily}`;
    const width = field.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
    return width / pen.measureText('0').width;
  });
  expect(lettersPerLine).toBeGreaterThanOrEqual(8);

  // and no button covers them
  const field = await boxOf(chatInput(page));
  expect((await boxOf(menuButton(page))).right).toBeLessThanOrEqual(field.x);
  expect(field.right).toBeLessThanOrEqual((await boxOf(sendButton(page))).x);
});
