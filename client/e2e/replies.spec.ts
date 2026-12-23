/** The row of the replies, with more of them than it can show, played against the real client. */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

import { ask, chat, chatInput, reply } from './chatPage.ts';
import { botText, GREETING, startFormApi } from './formApi.ts';

/** Two rows of them at 1440 px. */
const REPLIES = [
  'How does Alex draw a harbor?',
  'With which compass?',
  'And in the fog?',
  'Who reads the maps?',
  'Where are they sold?',
];
const [FIRST = ''] = REPLIES;

let api: FakeApi;

test.beforeEach(async () => {
  api = await startFormApi();
  api.handlers.init = (socket) => {
    socket.sendResponses({ buttons: REPLIES.map((text) => ({ text })), responses: [botText(GREETING)] });
  };
});

test.afterEach(async () => {
  await api.close();
});

async function openPage(page: Page, width: number, height: number) {
  await page.setViewportSize({ height, width });
  await page.goto('/');
  await expect(reply(page, FIRST)).toBeVisible();
}

const rowHeight = (page: Page) =>
  page
    .getByRole('group', { includeHidden: true, name: 'Suggested replies' })
    .evaluate((row) => row.getBoundingClientRect().height);

test('keeps its height while an answer is on its way, for the text above not to move', async ({ page }) => {
  await openPage(page, 1440, 900);
  const height = await rowHeight(page);
  expect(height).toBeGreaterThan(44);
  api.handlers.userMessage = () => undefined;

  await ask(page, 'Where does Alex live?');

  await expect(chat(page).getByText('Where does Alex live?')).toBeVisible();
  await expect(reply(page, FIRST)).toBeHidden();
  expect(await rowHeight(page)).toBe(height);
});

for (const [name, width, height] of [
  ['a phone', 390, 844],
  ['a phone in landscape', 844, 390],
  ['a low window', 720, 450],
] as const)
  test(`is one row in ${name}, which shows whole each reply that the keyboard reaches`, async ({
    browserName,
    page,
  }) => {
    await openPage(page, width, height);
    expect(await rowHeight(page)).toBe(44);
    await expect(reply(page, REPLIES.at(-1) ?? '')).not.toBeInViewport({ ratio: 0.98 });

    // Safari goes to the buttons with Option and Tab
    const back = browserName === 'webkit' ? 'Alt+Shift+Tab' : 'Shift+Tab';
    await chatInput(page).focus();
    await page.keyboard.press(back);
    await expect(page.getByRole('button', { name: 'Menu' })).toBeFocused();
    for (const text of REPLIES.toReversed()) {
      await page.keyboard.press(back);
      await expect(reply(page, text)).toBeFocused();
      // the row scrolls by whole pixels: a fraction of one can stay out
      await expect(reply(page, text)).toBeInViewport({ ratio: 0.98 });
    }
  });
