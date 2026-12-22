/**
 * What once left an empty page, played in Chromium against the real client: a browser that blocks the storage of the
 * site.
 */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { ServerMessage } from '@cv-assistant/contract/payloads.ts';

import type { FakeApi } from './fakeApi.ts';

import { startFakeApi, streamAnswer } from './fakeApi.ts';

const DATE = '2026-12-07T10:00:00.000Z';
const WELCOME = 'Hello, I am the assistant of Alex Martin.';
const ANSWER = 'Alex goes hiking in the Alps.';

const llmText = (text: string): ServerMessage => ({
  content: { isVerified: false, text },
  date: DATE,
  id: 'q1_response0',
  type: 'LLM_RESPONSE',
});

let api: FakeApi;

test.beforeEach(async () => {
  api = await startFakeApi({
    init: (socket) => {
      socket.sendResponses({
        buttons: [],
        responses: [{ content: WELCOME, date: DATE, id: 'init', type: 'TEXT_RESPONSE' }],
      });
    },
    start: () => ({ conversationId: 'conversation-1', responses: [], userId: 'user-1' }),
    userMessage: (_message, socket) => {
      streamAnswer(socket, { responses: [llmText(ANSWER)] })();
    },
  });
});

test.afterEach(async () => {
  await api.close();
});

const chat = (page: Page) => page.locator('#messages-container');

async function ask(page: Page, question: string) {
  await expect(chat(page).getByText(WELCOME)).toBeVisible();
  const input = page.getByRole('textbox', { name: 'Write a message to the chatbot' });
  await input.fill(question);
  await expect(input).toHaveValue(question);
  await input.press('Enter');
}

test('holds a conversation in a browser that blocks the storage of the site', async ({ page }) => {
  await page.addInitScript(() => {
    for (const storage of ['localStorage', 'sessionStorage']) {
      Object.defineProperty(window, storage, {
        get: () => {
          throw new DOMException('Access is denied for this document.', 'SecurityError');
        },
      });
    }
  });
  await page.goto('/');

  await ask(page, 'What does Alex do on weekends?');
  await expect(chat(page).getByText(ANSWER)).toBeVisible();

  // the reset starts a conversation of the same visitor: the page kept their id
  await page.getByRole('button', { name: 'settings' }).click();
  await page.getByRole('button', { name: 'reset' }).click();
  await expect(chat(page).getByText(ANSWER)).toHaveCount(0);
  await expect(chat(page).getByText(WELCOME)).toBeVisible();
  expect(api.startRequests).toMatchObject([{ userId: null }, { conversationId: null, userId: 'user-1' }]);
});
