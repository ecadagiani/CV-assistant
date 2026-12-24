/** What the page tells by its colors, in those that the visitor chose for every page (the high contrast of Windows). */
import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { FakeApi } from './helpers/fakeApi.ts';

import { chatInput, reply, sendButton } from './helpers/chatPage.ts';
import { skill, startDeckApi } from './helpers/deck.ts';
import { openPage, startFormApi } from './helpers/formApi.ts';
import { DESKTOP, openAnswer } from './helpers/layoutApi.ts';
import { askLongQuestion, openPage as openLongPage, startPageApi } from './helpers/pageApi.ts';
import { wheel } from './helpers/scroll.ts';
import { test } from './helpers/test.ts';

let api: FakeApi;

test.use({ contextOptions: { forcedColors: 'active' } });
test.skip(({ browserName }) => browserName === 'webkit', 'WebKit has no forced colors');

test.afterEach(async () => {
  await api.close();
});

const button = (page: Page, name: string) => page.getByRole('button', { exact: true, name });

/** The value of a color of the system, such as GrayText, in the pages of this visitor. */
const systemColor = (page: Page, name: string) =>
  page.evaluate((color) => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.cssText = `forced-color-adjust: none; color: ${color};`;
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  }, name);

/** The colors of the control are those of a selection: its text can be read on its ground, and its ring be seen on it. */
async function expectFull(control: Locator) {
  await expect(control).toBeVisible();
  const colors = await control.evaluate((element: HTMLElement) => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.cssText = 'forced-color-adjust: none; color: HighlightText; background: Highlight;';
    const { backgroundColor: ground, color: text } = getComputedStyle(probe);
    probe.remove();
    element.focus({ focusVisible: true });
    const { backgroundColor, color, forcedColorAdjust, outlineColor } = getComputedStyle(element);
    return { expected: [ground, text, text, 'none'], real: [backgroundColor, color, outlineColor, forcedColorAdjust] };
  });
  expect(colors.real).toStrictEqual(colors.expected);
}

test('shows the signs of the full buttons of the input', async ({ page }) => {
  api = await startFormApi();
  await openPage(page);
  await chatInput(page).fill('What does Alex do?');
  await expectFull(sendButton(page));

  await button(page, 'Menu').click();
  await expectFull(page.locator('button[aria-expanded="true"]'));
});

test('shows the text of the button that sends the contact form', async ({ page }) => {
  api = await startFormApi();
  await openPage(page);
  await reply(page, 'Write to Eden').click();
  await expect(page.getByRole('form', { name: 'Write to Eden' })).toBeVisible();

  await expectFull(button(page, 'Send'));
});

test('shows the text of the way down', async ({ page }) => {
  api = await startPageApi();
  await openLongPage(page, 390, 844);
  for (const question of ['How does Alex draw a harbor?', 'With which compass?'])
    await askLongQuestion(page, api, question);
  await wheel(page, -5000);

  await expectFull(button(page, 'Latest answer'));
});

test('underlines the language in use alone', async ({ page }) => {
  api = await startFormApi();
  await openPage(page);
  const line = (name: string) => page.getByRole('radio', { name }).locator('+ *');

  for (const [current, other] of [
    ['English', 'Français'],
    ['Français', 'English'],
  ] as const) {
    await page.getByRole('radio', { name: current }).check();
    await expect(line(current)).toHaveCSS('border-bottom', `2px solid ${await systemColor(page, 'CanvasText')}`);
    await expect(line(other)).toHaveCSS('border-bottom-width', '0px');
  }
});

test('gives another color to what does nothing', async ({ page }) => {
  api = await startFormApi();
  await page.goto('/?incognito=true');
  await button(page, 'Menu').click();
  const gray = await systemColor(page, 'GrayText');
  expect(gray).not.toBe(await systemColor(page, 'CanvasText'));

  await expect(page.getByRole('menuitem', { name: 'Start over' })).toHaveCSS('color', gray);
  await openPage(page);
  await expect(sendButton(page)).toBeDisabled();
  await expect(sendButton(page)).toHaveCSS('color', gray);
  await chatInput(page).fill('What does Alex do?');
  await expect(sendButton(page)).not.toHaveCSS('color', gray);
});

test('tells the full cells of a skill from the hollow ones, and shows where the focus is', async ({ page }) => {
  api = await startDeckApi();
  await openAnswer(page, DESKTOP);

  const cells = skill(page, /^Cooking,/).locator('[aria-hidden] > i');
  await expect(cells).toHaveCount(5);
  const grounds = await cells.evaluateAll((all) => all.map((cell) => getComputedStyle(cell).backgroundColor));
  const full = await systemColor(page, 'CanvasText');
  expect(grounds.map((ground) => ground === full)).toStrictEqual([true, true, true, true, false]);

  const box = skill(page, /^Knives,/).locator('> *');
  await expect(box).toHaveCSS('outline-style', 'none');
  await skill(page, /^Cooking,/).focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(box).toHaveCSS('outline-style', 'solid');
  await expect(box).toHaveCSS('outline-color', await systemColor(page, 'Highlight'));
});
