/** The menu of commands and settings, which opens from its button or from a slash in the input. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import {
  boxOf,
  button,
  chatInput,
  contactForm,
  menuButton,
  openPage,
  openPageAt,
  pressShiftTab,
} from './helpers/chatPage.ts';
import { startFormApi } from './helpers/formApi.ts';
import { testWith } from './helpers/test.ts';

const test = testWith(startFormApi);

const menu = (page: Page) => page.getByRole('menu', { name: 'Menu' });
const setting = (page: Page, name: string) => page.getByRole('menuitemradio', { name });
const theme = (page: Page) => page.locator('html').getAttribute('data-theme');

async function press(page: Page, ...keys: string[]) {
  for (const key of keys) await page.keyboard.press(key);
}

test('works with the keyboard alone, from its button', async ({ page }) => {
  await openPage(page);
  await expect(chatInput(page)).toBeFocused();

  await pressShiftTab(page);
  // a key held down repeats itself: it opens the menu, and must run nothing in it
  for (let count = 0; count < 3; count += 1) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(menu(page)).toBeFocused();

  // up from the end: the row of the head, then the one of the theme, whose third choice is "Dark"
  await press(page, 'ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowRight', 'Enter');
  await expect(setting(page, 'Dark')).toBeChecked();
  expect(await theme(page)).toBe('dark');
  await expect(menu(page)).toBeVisible();

  await press(page, 'Escape');
  await expect(menu(page)).toBeHidden();
  await expect(chatInput(page)).toBeFocused();
});

test('works with the keyboard alone, from a slash in the input', async ({ api, page }) => {
  await openPage(page);
  await page.keyboard.type('/the dark'); // the start of "Theme", then one of its choices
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
  await expect(contactForm(page)).toBeVisible();
  expect(api.userMessages).toMatchObject([{ content: { payload: 'contact_simple', text: 'Write to Eden' } }]);
});

test('stays closed, and leaves the question alone, when a slash is typed in front of it', async ({ page }) => {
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

test('follows the keyboard in a short window, even when its rows scroll under a mouse at rest', async ({ page }) => {
  await openPageAt(page, 320, 256);
  await menuButton(page).click();
  await page.getByRole('menuitem', { name: 'Write to Eden' }).hover();

  for (const name of ['Start over', 'EN', 'Auto', 'Still', 'Write to Eden']) {
    await press(page, 'ArrowDown');
    await page.waitForTimeout(150); // a scroll sends its pointer event a little later
    const id = await menu(page).getAttribute('aria-activedescendant');
    await expect(page.locator(`[id="${id ?? ''}"]`)).toContainText(name);
  }
});

test('makes each choice large enough for a finger', async ({ page }) => {
  await openPage(page);
  await menuButton(page).click();

  for (const choice of await page.getByRole('menuitemradio').all()) {
    const { height, width } = await boxOf(choice);
    expect(Math.min(height, width)).toBeGreaterThanOrEqual(44);
  }
});

test('selects no text on a long press, even in Safari', async ({ page }) => {
  await openPage(page);
  await menuButton(page).click();

  for (const pressed of [button(page, 'Close the menu'), page.getByRole('menuitem', { name: 'Start over' })])
    await expect(pressed).toHaveCSS('-webkit-user-select', 'none');
});

test('covers the language switch in a short window', async ({ page }) => {
  await openPageAt(page, 667, 331);
  await menuButton(page).click();

  // the switch is behind the right end of this row: Playwright only clicks there if nothing covers the row
  const row = page.getByRole('menuitem', { name: 'Start over' });
  const { width } = await boxOf(row);
  await row.click({ position: { x: width - 30, y: 10 } });

  await expect(menu(page)).toBeHidden();
});

test('keeps the theme, the movement of the head and the language after a reload', async ({ page }) => {
  await openPage(page);
  await menuButton(page).click();
  // three changes: the tests start with a still head, the theme of the system, and English
  for (const name of ['Moving', 'Light', 'FR']) await setting(page, name).click();
  await expect(page.getByRole('menuitem', { name: 'Recommencer' })).toBeVisible();

  await page.reload();
  await menuButton(page).click();

  for (const name of ['Animé', 'Clair', 'FR']) await expect(setting(page, name)).toBeChecked();
  expect(await theme(page)).toBe('light');
});
