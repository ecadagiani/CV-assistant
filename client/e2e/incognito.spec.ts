/**
 * The incognito flag of the query string, played in Chromium against the real client:
 * a value that is not JSON still renders the page, and incognito mode sends nothing.
 */
import { expect, test } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

import { startFakeApi } from './fakeApi.ts';

const DATE = '2026-12-07T10:00:00.000Z';

let api: FakeApi;

test.beforeEach(async () => {
  api = await startFakeApi({
    init: (socket) => {
      socket.sendResponses({
        buttons: [],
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

test('renders the page when the flag is not JSON', async ({ page }) => {
  await page.goto('/?incognito=yes');

  await expect(page.getByText('Hello, I am the assistant of Alex Martin.')).toBeVisible();
});

test('sends nothing on Enter in incognito mode', async ({ page }) => {
  await page.goto('/?incognito=true');
  await expect(page.getByText('Hello, I am the assistant of Alex Martin.')).toBeVisible();

  const input = page.getByRole('textbox', { name: 'Write a message to the chatbot' });
  await input.fill('What does Alex do on weekends?');
  await input.press('Enter');

  await expect(page.getByRole('button', { name: 'Send a message to the chatbot' })).toBeDisabled();
  await expect(input).toHaveValue('What does Alex do on weekends?');
  expect(api.userMessages).toStrictEqual([]);
});
