/** The field where the visitor writes: its lines, the room that they take, and the button that sends them. */
import type { Locator } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

import { boxOf, chatInput, sendButton } from './chatPage.ts';
import { openPage, startFormApi } from './formApi.ts';

const LINE = 24;

let api: FakeApi;

test.beforeEach(async () => {
  api = await startFormApi();
});

test.afterEach(async () => {
  await api.close();
});

const heightOf = async (element: Locator) => (await boxOf(element)).height;

test('grows with its lines, six at most, then takes one again once sent', async ({ page }) => {
  await openPage(page);
  const oneLine = await heightOf(chatInput(page));

  await chatInput(page).fill('One\nTwo\nThree');
  expect(await heightOf(chatInput(page))).toBe(oneLine + 2 * LINE);
  await chatInput(page).fill('1\n2\n3\n4\n5\n6\n7\n8');
  expect(await heightOf(chatInput(page))).toBe(oneLine + 5 * LINE);

  await sendButton(page).click();
  await expect(chatInput(page)).toHaveValue('');
  expect(await heightOf(chatInput(page))).toBe(oneLine);
});

for (const key of ['Control+Enter', 'Alt+Enter'])
  test(`makes a line with ${key}, that the visitor can undo`, async ({ page }) => {
    await openPage(page);
    await chatInput(page).pressSequentially('One two');
    for (let count = 0; count < 3; count += 1) await page.keyboard.press('ArrowLeft');

    await page.keyboard.press(key);
    await expect(chatInput(page)).toHaveValue('One \ntwo');
    await page.keyboard.type('or ');
    await expect(chatInput(page)).toHaveValue('One \nor two');
    expect(api.userMessages).toStrictEqual([]);

    // the engines undo by words or by larger pieces
    await expect(async () => {
      await page.keyboard.press('ControlOrMeta+z');
      expect(['One two', '']).toContain(await chatInput(page).inputValue());
    }).toPass({ timeout: 5000 });
  });

test('makes no line past the last character, and keeps those it has', async ({ page }) => {
  await openPage(page);
  const text = 'x'.repeat(256);
  await chatInput(page).fill(text);
  await page.keyboard.press('ArrowLeft');

  await page.keyboard.press('Control+Enter');

  await expect(chatInput(page)).toHaveValue(text);
});

test('shows the focus on the button that sends in a red made for its ground, light or dark', async ({
  browserName,
  page,
}) => {
  await openPage(page);
  await chatInput(page).fill('What does Alex do?');
  // Safari goes to the buttons with Option and Tab
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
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

test('leaves room for the words on a phone whose font is twice as large', async ({ page }) => {
  await page.setViewportSize({ height: 844, width: 390 });
  await openPage(page);
  await page.addStyleTag({ content: 'html { font-size: 200%; }' });

  const lettersInLine = await chatInput(page).evaluate((field) => {
    const { fontFamily, fontSize, paddingLeft, paddingRight } = getComputedStyle(field);
    const pen = document.createElement('canvas').getContext('2d');
    if (!pen) throw new TypeError('This browser draws no text');
    pen.font = `${fontSize} ${fontFamily}`;
    const width = field.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
    return width / pen.measureText('0').width;
  });

  expect(lettersInLine).toBeGreaterThanOrEqual(8);
  // and no button stands over them
  const field = await boxOf(chatInput(page));
  const menu = await boxOf(page.getByRole('button', { name: 'Menu' }));
  expect(menu.x + menu.width).toBeLessThanOrEqual(field.x);
  expect(field.x + field.width).toBeLessThanOrEqual((await boxOf(sendButton(page))).x);
});
