/** What a visitor keeps when the server is late, refuses them or goes away: their question and their conversation. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { StartResponse } from '@cv-assistant/contract/payloads.ts';

import type { ChatSocket } from './helpers/fakeApi.ts';

import { serverLlmText, serverText } from '../test/helpers/textMessages.ts';
import { ask, chat, chatInput, notice, restart, sendButton, suggestedReply } from './helpers/chatPage.ts';
import { holdNextMessage, startFakeApi } from './helpers/fakeApi.ts';
import { pastMessages, pastText, serveHistory } from './helpers/pastConversation.ts';
import { startStream } from './helpers/streamedAnswer.ts';
import { testWith } from './helpers/test.ts';

const GREETING = 'Hello, I am the assistant of Alex Martin.';
const QUESTION = 'What does Alex do on weekends?';
const ANSWER = 'Alex goes hiking.';
const LOST = 'Connection lost';
const FAILED = 'The conversation could not be opened.';
const SLOW = 'The conversation is slow to open.';

const FIRST_CONVERSATION: StartResponse = { conversationId: 'conversation-1', responses: [], userSecret: 'secret-1' };

const answer = (socket: ChatSocket) => {
  socket.sendResponses({ responses: [serverText('answer', ANSWER)] });
};

const test = testWith(() =>
  startFakeApi({
    init: (socket) => {
      socket.sendResponses({
        buttons: [{ payload: 'skills', text: { en: 'Skills', fr: 'Compétences' } }],
        responses: [serverText(`greeting of ${socket.conversationId}`, GREETING)],
      });
    },
    start: () => FIRST_CONVERSATION,
    userMessage: (_message, socket) => {
      answer(socket);
    },
  }),
);

/** The texts of the conversation, from top to bottom. */
const texts = (page: Page) => chat(page).getByText(/^(Hello, I am|What does Alex|Alex goes)/);

test('holds a question typed before the server is ready, then sends it once, after the greeting', async ({
  api,
  page,
}) => {
  const start = Promise.withResolvers<StartResponse>();
  api.handlers.start = () => start.promise;
  await page.goto('/');

  await ask(page, QUESTION);
  await expect(chat(page).getByText(QUESTION)).toBeVisible();
  await expect(chatInput(page)).toHaveValue('');

  start.resolve(FIRST_CONVERSATION);
  await expect(texts(page)).toHaveText([GREETING, QUESTION, ANSWER]);
  expect(api.userMessages).toMatchObject([{ content: { text: QUESTION } }]);
});

test('reconnects on its own, then sends the question asked meanwhile', async ({ api, page }) => {
  await page.goto('/');
  await expect(suggestedReply(page, 'Skills')).toBeEnabled();

  api.goOffline();
  await expect(notice(page, LOST)).toBeVisible();
  await expect(suggestedReply(page, 'Skills')).toBeDisabled();
  await ask(page, QUESTION);
  await expect(chat(page).getByText(QUESTION)).toBeVisible();

  api.goOnline();
  await expect(texts(page)).toHaveText([GREETING, QUESTION, ANSWER], { timeout: 10_000 });
  await expect(notice(page, LOST)).toBeHidden();
  expect(api.userMessages).toHaveLength(1);
  expect(api.startRequests).toHaveLength(1);
});

test('completes an answer that was cut halfway, in place, once the connection is back', async ({ api, page }) => {
  const answerId = 'q1_response0';
  api.handlers.userMessage = (_message, socket) => {
    startStream(socket, answerId);
    socket.sendStream({ content: 'Alex goes', isDone: false, messageId: answerId });
  };
  await page.goto('/');
  await expect(suggestedReply(page, 'Skills')).toBeEnabled();
  await ask(page, QUESTION);
  await expect(texts(page)).toHaveText([GREETING, QUESTION, 'Alex goes']);
  const cutAnswer = await texts(page).last().elementHandle();

  api.goOffline();
  await expect(notice(page, LOST)).toBeVisible();
  // meanwhile, the server finishes the answer and stores it
  const exchange = {
    answers: [serverLlmText(answerId, ANSWER), pastText('q1_response1', 'Alex goes sailing too.')],
    question: QUESTION,
  };
  serveHistory(api, pastMessages(pastText('greeting of conversation-1', GREETING), [[exchange]]), [
    { payload: 'contact', text: { en: 'Contact', fr: 'Contact' } },
  ]);
  api.goOnline();

  await expect(suggestedReply(page, 'Contact')).toBeEnabled({ timeout: 10_000 });
  await expect(texts(page)).toHaveText([GREETING, QUESTION, ANSWER, 'Alex goes sailing too.']);
  expect(await cutAnswer.evaluate((element) => element.isConnected && element.textContent)).toBe(ANSWER);
  expect(api.userMessages).toHaveLength(1);
});

test('reconnects a visitor whom the server blocks after the delay that it gives, and not before', async ({
  api,
  page,
}) => {
  const retryDelay = 3000;
  api.handlers.block = () => (api.connectionTimes.length === 1 ? retryDelay : null);
  await page.goto('/');

  await expect(notice(page, LOST)).toBeVisible();
  await expect(chat(page).getByText(GREETING)).toBeVisible();

  await expect(notice(page, LOST)).toBeHidden();
  const [first = 0, second = 0, ...others] = api.connectionTimes;
  expect(second - first).toBeGreaterThanOrEqual(retryDelay);
  expect(others).toStrictEqual([]);
});

for (const status of [403, 429, 500])
  test(`offers to try again when /api/start answers ${String(status)}, then sends the question asked meanwhile`, async ({
    api,
    page,
  }) => {
    api.handlers.start = () => status;
    await page.goto('/');
    await expect(notice(page, FAILED)).toBeVisible();
    await ask(page, QUESTION);
    expect(api.connectionTimes).toStrictEqual([]);

    api.handlers.start = () => FIRST_CONVERSATION;
    await page.getByRole('button', { name: 'Try again' }).click();

    await expect(texts(page)).toHaveText([GREETING, QUESTION, ANSWER]);
    await expect(notice(page, FAILED)).toBeHidden();
  });

test('says when the conversation is slow to open', async ({ api, page }) => {
  const start = Promise.withResolvers<StartResponse>();
  api.handlers.start = () => start.promise;
  await page.clock.install();
  await page.goto('/');
  await expect(chatInput(page)).toBeVisible();

  await page.clock.runFor(8000);
  await expect(notice(page, SLOW)).toBeVisible();

  start.resolve(FIRST_CONVERSATION);
  await expect(notice(page, SLOW)).toBeHidden();
  await expect(texts(page)).toHaveText([GREETING]);
});

test('lets the visitor send again after 8 seconds of silence, and still shows a late answer', async ({ api, page }) => {
  const message = holdNextMessage(api);
  await page.clock.install();
  await page.goto('/');
  await expect(suggestedReply(page, 'Skills')).toBeVisible();
  await ask(page, QUESTION);
  const socket = await message;
  await chatInput(page).fill('Are you there?');
  await expect(sendButton(page)).toBeDisabled();

  await page.clock.runFor(8000);
  await expect(sendButton(page)).toBeEnabled();

  answer(socket);
  await expect(texts(page)).toHaveText([GREETING, QUESTION, ANSWER]);
});

test('keeps a late answer out of the conversation started since', async ({ api, page }) => {
  const message = holdNextMessage(api);
  await page.goto('/');
  await expect(suggestedReply(page, 'Skills')).toBeVisible();
  await ask(page, QUESTION);
  const socket = await message;

  api.handlers.start = () => ({ ...FIRST_CONVERSATION, conversationId: 'conversation-2' });
  await restart(page);
  await expect(texts(page)).toHaveText([GREETING]);
  expect(api.startRequests).toMatchObject([{}, { conversationId: null, userSecret: 'secret-1' }]);

  answer(socket);
  await api.waitForMessagesInFlight();
  await expect(texts(page)).toHaveText([GREETING]);

  const nextMessage = holdNextMessage(api);
  await ask(page, QUESTION);
  expect((await nextMessage).conversationId).toBe('conversation-2');
});
