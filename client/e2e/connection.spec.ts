/**
 * What the visitor keeps when the server is late, refuses, or goes away, played against the real client: the question
 * they typed, one conversation at a time, and an input that works again.
 */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { ServerMessage, StartResponse, UserMessage } from '@cv-assistant/contract/payloads.ts';

import type { ChatSocket } from './fakeApi.ts';

import { ask, chat, chatInput, notice, reply, restart, sendButton } from './chatPage.ts';
import { holdNextMessage, startFakeApi } from './fakeApi.ts';
import { pastMessages, pastText, serveHistory } from './pastConversation.ts';
import { testWith } from './testWith.ts';

const DATE = '2026-12-07T10:00:00.000Z';
const GREETING = 'Hello, I am the assistant of Alex Martin.';
const QUESTION = 'What does Alex do on weekends?';
const ANSWER = 'Alex goes hiking.';

const botText = (id: string, content: string): ServerMessage => ({ content, date: DATE, id, type: 'TEXT_RESPONSE' });
const LOST = 'Connection lost';
const FAILED = 'The conversation could not be opened.';
/** The texts of the conversation, from top to bottom. */
const texts = (page: Page) => chat(page).getByText(/^(Hello, I am|What does Alex|Alex goes)/);

let conversationCount = 0;

const newConversation = (): StartResponse => {
  conversationCount += 1;
  return { conversationId: `conversation-${String(conversationCount)}`, responses: [], userId: 'user-1' };
};

const answer = (socket: ChatSocket) => {
  socket.sendResponses({ responses: [botText('answer', ANSWER)] });
};

const test = testWith(() => {
  conversationCount = 0;
  return startFakeApi({
    init: (socket) => {
      socket.sendResponses({
        buttons: [{ payload: 'skills', text: { en: 'Skills', fr: 'Compétences' } }],
        responses: [botText(`greeting-${String(conversationCount)}`, GREETING)],
      });
    },
    start: newConversation,
    userMessage: (_message: UserMessage, socket) => {
      answer(socket);
    },
  });
});

test('a question typed before the server answers leaves once, after the greeting', async ({ api, page }) => {
  const start = Promise.withResolvers<StartResponse>();
  api.handlers.start = () => start.promise;
  await page.goto('/');

  await ask(page, QUESTION);
  await expect(chat(page).getByText(QUESTION)).toBeVisible();
  await expect(chatInput(page)).toHaveValue('');

  start.resolve(newConversation());
  await expect(texts(page)).toHaveText([GREETING, QUESTION, ANSWER]);
  expect(api.userMessages).toMatchObject([{ content: { text: QUESTION } }]);
});

test('the connection comes back by itself, with the question asked meanwhile', async ({ api, page }) => {
  await page.goto('/');
  await expect(reply(page, 'Skills')).toBeEnabled();

  api.setDown(true);
  await expect(notice(page, LOST)).toBeVisible();
  await expect(reply(page, 'Skills')).toBeDisabled();
  await ask(page, QUESTION);
  await expect(chat(page).getByText(QUESTION)).toBeVisible();

  api.setDown(false);
  await expect(texts(page)).toHaveText([GREETING, QUESTION, ANSWER], { timeout: 10_000 });
  await expect(notice(page, LOST)).toBeHidden();
  expect(api.userMessages).toHaveLength(1);
  expect(api.startRequests).toHaveLength(1);
});

test('an answer cut in the middle of its text ends in place once the connection is back', async ({ api, page }) => {
  const llmText = (text: string): ServerMessage => ({
    content: { isVerified: false, text },
    date: DATE,
    id: 'q1_response0',
    type: 'LLM_RESPONSE',
  });
  api.handlers.userMessage = (_message, socket) => {
    socket.sendResponses({ buttons: [], keepWaiting: true, responses: [{ ...llmText(''), noDelay: true }] });
    socket.sendStream('q1_response0', 'Alex goes', false);
  };
  await page.goto('/');
  await expect(reply(page, 'Skills')).toBeEnabled();
  await ask(page, QUESTION);
  await expect(texts(page)).toHaveText([GREETING, QUESTION, 'Alex goes']);
  const started = await texts(page).last().elementHandle();

  api.setDown(true);
  await expect(notice(page, LOST)).toBeVisible();
  // the server ends the answer meanwhile, and keeps it
  const exchange = {
    answers: [llmText(ANSWER), pastText('q1_response1', 'Alex goes sailing too.')],
    question: QUESTION,
  };
  serveHistory(api, pastMessages(pastText('greeting-1', GREETING), [[exchange]]), [
    { payload: 'contact', text: { en: 'Contact', fr: 'Contact' } },
  ]);
  api.setDown(false);

  await expect(reply(page, 'Contact')).toBeEnabled({ timeout: 10_000 });
  await expect(texts(page)).toHaveText([GREETING, QUESTION, ANSWER, 'Alex goes sailing too.']);
  expect(await started.evaluate((element) => element.isConnected && element.textContent)).toBe(ANSWER);
  expect(api.userMessages).toHaveLength(1);
});

test('a blocked client connects again after the delay of the server, and not before', async ({ api, page }) => {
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
  test(`the page says the same, and opens on the second try, when /api/start answers ${String(status)}`, async ({
    api,
    page,
  }) => {
    api.handlers.start = () => status;
    await page.goto('/');
    await expect(notice(page, FAILED)).toBeVisible();
    await ask(page, QUESTION);
    expect(api.connectionTimes).toStrictEqual([]);

    api.handlers.start = newConversation;
    await page.getByRole('button', { name: 'Try again' }).click();

    await expect(texts(page)).toHaveText([GREETING, QUESTION, ANSWER]);
    await expect(notice(page, FAILED)).toBeHidden();
  });

test('the page says that an opening lasts', async ({ api, page }) => {
  const start = Promise.withResolvers<StartResponse>();
  api.handlers.start = () => start.promise;
  await page.clock.install();
  await page.goto('/');
  await expect(chatInput(page)).toBeVisible();

  await page.clock.runFor(8000);
  await expect(notice(page, 'The conversation is slow to open.')).toBeVisible();

  start.resolve(newConversation());
  await expect(notice(page, 'The conversation is slow to open.')).toBeHidden();
  await expect(texts(page)).toHaveText([GREETING]);
});

test('the input works again after 8 seconds of silence, and a late answer still comes', async ({ api, page }) => {
  const question = holdNextMessage(api);
  await page.clock.install();
  await page.goto('/');
  await expect(reply(page, 'Skills')).toBeVisible();
  await ask(page, QUESTION);
  const socket = await question;
  await chatInput(page).fill('Are you there?');
  await expect(sendButton(page)).toBeDisabled();

  await page.clock.runFor(8000);
  await expect(sendButton(page)).toBeEnabled();

  answer(socket);
  await expect(texts(page)).toHaveText([GREETING, QUESTION, ANSWER]);
});

test('a late answer never enters the conversation started after it', async ({ api, page }) => {
  const question = holdNextMessage(api);
  await page.goto('/');
  await expect(reply(page, 'Skills')).toBeVisible();
  await ask(page, QUESTION);
  const socket = await question;

  await restart(page);
  await expect(texts(page)).toHaveText([GREETING]);
  expect(api.startRequests).toMatchObject([{}, { conversationId: null, userId: 'user-1' }]);

  answer(socket);
  await api.roundTrip();
  await expect(texts(page)).toHaveText([GREETING]);

  const nextQuestion = holdNextMessage(api);
  await ask(page, QUESTION);
  expect((await nextQuestion).conversationId).toBe('conversation-2');
});
