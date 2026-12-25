/** The replies suggested above the input: what a click sends, and how a row holds more of them than it can show. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { FakeApi } from './helpers/fakeApi.ts';

import { ask, chat, chatInput, menuButton, openPage, pressShiftTab, suggestedReply } from './helpers/chatPage.ts';
import { botText, GREETING, SKILLS_QUESTION, startFormApi } from './helpers/formApi.ts';
import { testWith } from './helpers/test.ts';

const FIRST_REPLY = 'How does Alex draw a harbor?';
const LAST_REPLY = 'Where are they sold?';
/** Two rows of them on a page of 1440 px. */
const REPLIES = [FIRST_REPLY, 'With which compass?', 'And in the fog?', 'Who reads the maps?', LAST_REPLY];

const test = testWith(startFormApi);

/** Opens the page on a greeting that suggests all the REPLIES. */
async function openWithReplies(page: Page, api: FakeApi, size: { height: number; width: number }) {
  api.handlers.init = (socket) => {
    socket.sendResponses({ buttons: REPLIES.map((text) => ({ text })), responses: [botText(GREETING)] });
  };
  await page.setViewportSize(size);
  await page.goto('/');
  await expect(suggestedReply(page, FIRST_REPLY)).toBeVisible();
}

const rowHeight = (page: Page) =>
  page
    .getByRole('group', { includeHidden: true, name: 'Suggested replies' })
    .evaluate((row) => row.getBoundingClientRect().height);

test('sends the whole text of a reply that shows a short label', async ({ api, page }) => {
  await openPage(page);

  await suggestedReply(page, 'Skills').click();

  await expect(chat(page).getByText(SKILLS_QUESTION)).toBeVisible();
  await api.waitForMessagesInFlight();
  expect(api.userMessages).toMatchObject([{ content: { payload: 'skills', text: SKILLS_QUESTION } }]);
});

test('keeps the height of the row while an answer is on its way, so that the text above does not move', async ({
  api,
  page,
}) => {
  await openWithReplies(page, api, { height: 900, width: 1440 });
  const height = await rowHeight(page);
  expect(height).toBeGreaterThan(44);
  api.handlers.userMessage = () => undefined;

  await ask(page, 'Where does Alex live?');

  await expect(chat(page).getByText('Where does Alex live?')).toBeVisible();
  await expect(suggestedReply(page, FIRST_REPLY)).toBeHidden();
  expect(await rowHeight(page)).toBe(height);
});

for (const [place, size] of [
  ['on a phone', { height: 844, width: 390 }],
  ['on a phone in landscape', { height: 390, width: 844 }],
  ['in a short window', { height: 450, width: 720 }],
] as const)
  test(`fits the replies in one row ${place}, and shows in full each one that the keyboard reaches`, async ({
    api,
    page,
  }) => {
    await openWithReplies(page, api, size);
    expect(await rowHeight(page)).toBe(44);
    await expect(suggestedReply(page, LAST_REPLY)).not.toBeInViewport({ ratio: 0.98 });

    await chatInput(page).focus();
    await pressShiftTab(page);
    await expect(menuButton(page)).toBeFocused();
    for (const text of REPLIES.toReversed()) {
      await pressShiftTab(page);
      await expect(suggestedReply(page, text)).toBeFocused();
      // the row scrolls by whole pixels: a fraction of one can stay out
      await expect(suggestedReply(page, text)).toBeInViewport({ ratio: 0.98 });
    }
  });
