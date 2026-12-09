/**
 * The incognito flag of the query string, played in Chromium against the real client:
 * incognito mode sends nothing, and a value of the flag it does not know turns it on.
 */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

import { startFakeApi } from './fakeApi.ts';

const DATE = '2026-12-07T10:00:00.000Z';
const QUESTION = 'What does Alex do on weekends?';

let api: FakeApi;

test.beforeEach(async () => {
  api = await startFakeApi({
    init: (socket) => {
      socket.sendResponses({
        buttons: [{ payload: 'skills', text: { en: 'Skills', fr: 'Compétences' } }],
        input: { data: {}, type: 'DEFAULT' },
        language: 'en',
        responses: [
          {
            content: 'Hello, I am the assistant of Alex Martin.',
            date: DATE,
            id: 'init_response0',
            type: 'TEXT_RESPONSE',
          },
        ],
      });
    },
    start: () => ({ buttons: [], conversationId: 'conversation-1', input: null, responses: [], userId: 'user-1' }),
    userMessage: () => undefined,
  });
});

test.afterEach(async () => {
  await api.close();
});

/**
 * Opens the page, then types the question and presses Enter once the textarea holds it. While the 3D background
 * loads, its Canvas suspends the page: React holds the commit of the typed value and puts the textarea back to
 * empty, so an Enter pressed at once would find nothing to send.
 */
async function askOnEnter(page: Page, search: string) {
  await page.goto(`/${search}`);
  await expect(page.getByText('Hello, I am the assistant of Alex Martin.')).toBeVisible();

  const input = page.getByRole('textbox', { name: 'Write a message to the chatbot' });
  await input.fill(QUESTION);
  await expect(input).toHaveValue(QUESTION);
  await input.press('Enter');
  return input;
}

test('receives the message sent on Enter by the time of the round trip, outside incognito mode', async ({ page }) => {
  await askOnEnter(page, '');
  // the client sent it: a failure here means it was never sent, a failure below that the barrier came too early
  await expect(page.locator('#messages-container').getByText(QUESTION)).toBeVisible();

  await api.roundTrip();
  expect(api.userMessages).toMatchObject([{ content: { text: QUESTION } }]);
});

test('sends nothing on Enter nor with a quick reply in incognito mode', async ({ page }) => {
  const input = await askOnEnter(page, '?incognito=true');
  const quickReply = page.getByRole('button', { name: 'Skills' });

  await expect(quickReply).toBeDisabled();
  await quickReply.click({ force: true }); // a click on the disabled button, as a visitor would try
  await expect(page.getByRole('button', { name: 'Send a message to the chatbot' })).toBeDisabled();
  await expect(input).toHaveValue(QUESTION);

  await api.roundTrip();
  expect(api.userMessages).toStrictEqual([]);
});

test('renders the page in incognito mode when the flag has a value it does not know', async ({ page }) => {
  const input = await askOnEnter(page, '?incognito=yes');

  await expect(page.getByRole('button', { name: 'Skills' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Send a message to the chatbot' })).toBeDisabled();
  await expect(input).toHaveValue(QUESTION);

  await api.roundTrip();
  expect(api.userMessages).toStrictEqual([]);
});
