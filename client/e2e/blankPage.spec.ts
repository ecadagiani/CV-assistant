/**
 * What once left an empty page, played against the real client: a browser that blocks the storage of the
 * site, and a message that React cannot update.
 */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { ServerMessage } from '@cv-assistant/contract/payloads.ts';

import type { ChatSocket, FakeApi } from './fakeApi.ts';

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

/** Replaces the text that follows the name in the answer, as the translation of a browser does. */
async function translate(page: Page) {
  await chat(page)
    .getByText('Alex', { exact: true })
    .evaluate((name) => {
      const translated = document.createElement('span');
      translated.textContent = ' randonne';
      name.nextSibling?.replaceWith(translated);
    });
  await expect(chat(page).getByText('randonne')).toBeVisible();
}

test('keeps the chat when React cannot update a translated message', async ({ page }) => {
  // each browser words this error its own way, in its message and in the console: its name is the same
  const errorNames: Promise<string>[] = [];
  page.on('console', (message) => {
    const [error] = message.args();
    if (message.type() !== 'error' || !error) return;
    errorNames.push(error.evaluate((value) => (value instanceof DOMException ? value.name : 'another error')));
  });
  const asked = new Promise<ChatSocket>((resolve) => {
    api.handlers.userMessage = (_message, socket) => {
      resolve(socket);
    };
  });
  await page.goto('/');
  await ask(page, 'What does Alex do on weekends?');
  const socket = await asked;
  socket.sendResponses({ buttons: [], keepWaiting: true, responses: [llmText('**Alex**')] });
  await expect(chat(page).getByText('Alex', { exact: true })).toBeVisible();

  // twice: the text comes back after the first failure, and only the first one is reported
  for (const activity of ['climbs', 'swims']) {
    socket.sendStream('q1_response0', `**Alex** ${activity}`, false);
    await expect(chat(page).getByText(`Alex ${activity}`)).toBeVisible();
    await translate(page);
    // React removes the text that the translation replaced
    socket.sendStream('q1_response0', '**Alex**', false);
    await expect(chat(page).getByText('This message cannot be displayed.')).toBeVisible();
  }
  const domErrors = (await Promise.all(errorNames)).filter((name) => name === 'NotFoundError');
  expect(domErrors).toHaveLength(1);
  await expect(chat(page).getByText(WELCOME)).toBeVisible();

  socket.sendResponses({ completesResponseId: 'q1_response0', responses: [llmText(ANSWER)] });
  await expect(chat(page).getByText(ANSWER)).toBeVisible();
  await expect(chat(page).getByText('This message cannot be displayed.')).toHaveCount(0);
});
