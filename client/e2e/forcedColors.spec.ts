/** The controls that stand out, in the colors that the visitor chose for every page (the high contrast of Windows). */
import type { Locator, Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

import { chatInput, reply, sendButton } from './chatPage.ts';
import { openPage, startFormApi } from './formApi.ts';
import { askLongQuestion, openPage as openLongPage, startPageApi } from './pageApi.ts';
import { wheel } from './scroll.ts';

let api: FakeApi;

test.use({ contextOptions: { forcedColors: 'active' } });
test.skip(({ browserName }) => browserName === 'webkit', 'WebKit has no forced colors');

test.afterEach(async () => {
  await api.close();
});

const button = (page: Page, name: string) => page.getByRole('button', { exact: true, name });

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

test('shows the signs of the full keys of the input', async ({ page }) => {
  api = await startFormApi();
  await openPage(page);
  await chatInput(page).fill('What does Alex do?');
  await expectFull(sendButton(page));

  await button(page, 'Menu').click();
  await expectFull(page.locator('button[aria-expanded="true"]'));
});

test('shows the text of the key that sends the contact form', async ({ page }) => {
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
