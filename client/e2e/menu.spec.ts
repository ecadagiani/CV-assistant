/** The menu of the input, played with the keyboard and with the mouse in the three engines. */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

import { chatInput } from './chatPage.ts';
import { openPage, startFormApi } from './formApi.ts';

let api: FakeApi;

test.beforeEach(async () => {
  api = await startFormApi();
});

test.afterEach(async () => {
  await api.close();
});

const menu = (page: Page) => page.getByRole('menu', { name: 'Menu' });
const setting = (page: Page, name: string) => page.getByRole('menuitemradio', { name });
const theme = (page: Page) => page.locator('html').getAttribute('data-theme');

async function press(page: Page, ...keys: string[]) {
  for (const key of keys) await page.keyboard.press(key);
}

test('works with the keyboard alone, from its button', async ({ browserName, page }) => {
  await openPage(page);
  await expect(chatInput(page)).toBeFocused();

  // Safari goes to the buttons with Option and Tab
  await press(page, browserName === 'webkit' ? 'Alt+Shift+Tab' : 'Shift+Tab');
  // a key that stays down repeats itself: it opens the menu, and runs nothing in it
  for (let count = 0; count < 3; count += 1) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(menu(page)).toBeFocused();

  // from the last row: the face, then the theme, whose third choice is the dark one
  await press(page, 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowRight', 'Enter');
  await expect(setting(page, 'Dark')).toBeChecked();
  expect(await theme(page)).toBe('dark');
  await expect(menu(page)).toBeVisible();

  await press(page, 'Escape');
  await expect(menu(page)).toBeHidden();
  await expect(chatInput(page)).toBeFocused();
});

test('works with the keyboard alone, from a slash in the field', async ({ page }) => {
  await openPage(page);
  await page.keyboard.type('/the dark');
  await expect(page.getByRole('menu').getByRole('group')).toHaveCount(1);
  await expect(chatInput(page)).toBeFocused();

  await press(page, 'Enter');
  expect(await theme(page)).toBe('dark');
  await expect(chatInput(page)).toHaveValue('/');

  await press(page, 'Escape');
  await expect(chatInput(page)).toHaveValue('');
  await expect(chatInput(page)).toBeFocused();

  await page.keyboard.type('/write');
  await press(page, 'Enter');
  await expect(page.getByRole('form', { name: 'Write to Eden' })).toBeVisible();
  expect(api.userMessages).toMatchObject([{ content: { payload: 'contact_simple', text: 'Write to Eden' } }]);
});

test('leaves a question that a slash comes in front of', async ({ page }) => {
  await openPage(page);
  await page.keyboard.type('What does Alex do?');
  await chatInput(page).evaluate((field: HTMLTextAreaElement) => {
    field.setSelectionRange(0, 0);
  });
  await press(page, '/');
  await expect(chatInput(page)).toHaveValue('/What does Alex do?');
  await expect(page.getByRole('menu')).toHaveCount(0);

  await press(page, 'Escape');
  await expect(chatInput(page)).toHaveValue('/What does Alex do?');
});

test('follows the keyboard in a low window, whatever scrolls under a pointer at rest', async ({ page }) => {
  await page.setViewportSize({ height: 256, width: 320 });
  await openPage(page);
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('menuitem', { name: 'Write to Eden' }).hover();

  for (const name of ['Start over', 'EN', 'Auto', 'Still', 'Write to Eden']) {
    await press(page, 'ArrowDown');
    await page.waitForTimeout(150); // the pointer event that follows the scroll
    const id = await menu(page).getAttribute('aria-activedescendant');
    await expect(page.locator(`[id="${id ?? ''}"]`)).toContainText(name);
  }
});

test('gives each choice the room of a finger', async ({ page }) => {
  await openPage(page);
  await page.getByRole('button', { name: 'Menu' }).click();

  for (const choice of await page.getByRole('menuitemradio').all()) {
    const { height, width } = (await choice.boundingBox()) ?? { height: 0, width: 0 };
    expect(Math.min(height, width)).toBeGreaterThanOrEqual(44);
  }
});

test('lets a long press select none of its words, in Safari too', async ({ page }) => {
  await openPage(page);
  const button = page.getByRole('button', { name: 'Menu' });
  await button.click();

  for (const pressed of [button, page.getByRole('menuitem', { name: 'Start over' })])
    await expect(pressed).toHaveCSS('-webkit-user-select', 'none');
});

test('stands over the language in a low window', async ({ page }) => {
  await page.setViewportSize({ height: 331, width: 667 });
  await openPage(page);
  await page.getByRole('button', { name: 'Menu' }).click();

  // under the language, which stands at the right end of the top line: the click waits until nothing else would take it
  const row = page.getByRole('menuitem', { name: 'Start over' });
  const { width = 0 } = (await row.boundingBox()) ?? {};
  await row.click({ position: { x: width - 30, y: 10 } });

  await expect(menu(page)).toBeHidden();
});

test('keeps the theme, the face and the language after a reload', async ({ page }) => {
  await openPage(page);
  await page.getByRole('button', { name: 'Menu' }).click();
  // the settings of the tests start with a still face
  for (const name of ['Moving', 'Light', 'FR']) await setting(page, name).click();
  await expect(page.getByRole('menuitem', { name: 'Recommencer' })).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'Menu' }).click();

  for (const name of ['Animé', 'Clair', 'FR']) await expect(setting(page, name)).toBeChecked();
  expect(await theme(page)).toBe('light');
});
