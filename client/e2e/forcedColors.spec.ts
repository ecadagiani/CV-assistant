/** The page in the few colors that a visitor chose for every site, as with the high contrast of Windows. */
import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { FakeApi } from './helpers/fakeApi.ts';

import {
  button,
  chatInput,
  contactForm,
  menuButton,
  openPage,
  openPageAt,
  sendButton,
  suggestedReply,
} from './helpers/chatPage.ts';
import { startFormApi } from './helpers/formApi.ts';
import { DESKTOP, openAnswer } from './helpers/oneAnswerApi.ts';
import { askForLongAnswer, startRealisticApi } from './helpers/realisticApi.ts';
import { wheel } from './helpers/scroll.ts';
import { skill, startDeckApi } from './helpers/skillDeck.ts';
import { test } from './helpers/test.ts';

let api: FakeApi;

test.use({ contextOptions: { forcedColors: 'active' } });
test.skip(({ browserName }) => browserName === 'webkit', 'WebKit has no forced colors');

test.afterEach(async () => {
  await api.close();
});

/** What the visitor chose for a color of the system, such as GrayText. */
const systemColor = (page: Page, name: string) =>
  page.evaluate((color) => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.cssText = `forced-color-adjust: none; color: ${color};`;
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  }, name);

/** Checks that a filled control has the colors of a selected text: one behind, one for its content and focus ring. */
async function expectSelectionColors(control: Locator) {
  await expect(control).toBeVisible();
  const colors = await control.evaluate((element: HTMLElement) => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.cssText = 'forced-color-adjust: none; color: HighlightText; background: Highlight;';
    const { backgroundColor: selectionBackground, color: selectionText } = getComputedStyle(probe);
    probe.remove();
    element.focus({ focusVisible: true });
    const { backgroundColor, color, forcedColorAdjust, outlineColor } = getComputedStyle(element);
    return {
      expected: [selectionBackground, selectionText, selectionText, 'none'],
      real: [backgroundColor, color, outlineColor, forcedColorAdjust],
    };
  });
  expect(colors.real).toStrictEqual(colors.expected);
}

test('shows the icons of the send button and of the open menu', async ({ page }) => {
  api = await startFormApi();
  await openPage(page);

  await chatInput(page).fill('What does Alex do?');
  await expectSelectionColors(sendButton(page));

  await menuButton(page).click();
  await expectSelectionColors(page.locator('button[aria-expanded="true"]'));
});

test('shows the text of the button that sends the contact form', async ({ page }) => {
  api = await startFormApi();
  await openPage(page);

  await suggestedReply(page, 'Write to Eden').click();

  await expect(contactForm(page)).toBeVisible();
  await expectSelectionColors(button(page, 'Send'));
});

test('shows the text of the button "Latest answer"', async ({ page }) => {
  api = await startRealisticApi();
  await openPageAt(page, 390, 844);
  await askForLongAnswer(page, api, 'How does Alex draw a harbor?');
  await askForLongAnswer(page, api, 'With which compass?');

  await wheel(page, -5000);

  await expectSelectionColors(button(page, 'Latest answer'));
});

test('underlines only the language in use', async ({ page }) => {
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

test('grays out what is disabled', async ({ page }) => {
  api = await startFormApi();
  await page.goto('/?incognito=true');
  await menuButton(page).click();
  const gray = await systemColor(page, 'GrayText');
  expect(gray).not.toBe(await systemColor(page, 'CanvasText'));
  await expect(page.getByRole('menuitem', { name: 'Start over' })).toHaveCSS('color', gray);

  await openPage(page);
  await expect(sendButton(page)).toBeDisabled();
  await expect(sendButton(page)).toHaveCSS('color', gray);

  await chatInput(page).fill('What does Alex do?');
  await expect(sendButton(page)).not.toHaveCSS('color', gray);
});

test('tells the full cells of a skill from the empty ones, and shows which skill has the focus', async ({ page }) => {
  api = await startDeckApi();
  await openAnswer(page, DESKTOP);

  const cells = skill(page, /^Cooking,/).locator('[aria-hidden] > i');
  await expect(cells).toHaveCount(5);
  const backgrounds = await cells.evaluateAll((all) => all.map((cell) => getComputedStyle(cell).backgroundColor));
  const full = await systemColor(page, 'CanvasText');
  expect(backgrounds.map((background) => background === full)).toStrictEqual([true, true, true, true, false]);

  const box = skill(page, /^Knives,/).locator('> *');
  await expect(box).toHaveCSS('outline-style', 'none');
  await skill(page, /^Cooking,/).focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(box).toHaveCSS('outline-style', 'solid');
  await expect(box).toHaveCSS('outline-color', await systemColor(page, 'Highlight'));
});
