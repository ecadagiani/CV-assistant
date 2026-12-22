/**
 * The reference conversation, played in Chromium against the real client:
 * welcome, a button, a free question answered by the LLM in streaming, the contact form,
 * and the conversation found again after a reload.
 */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { ChatInput, ServerMessage, StartResponse } from '@cv-assistant/contract/payloads.ts';

import type { ChatSocket, FakeApi } from './fakeApi.ts';

import { startFakeApi, streamAnswer } from './fakeApi.ts';

const DATE = '2026-12-07T10:00:00.000Z';
const SKILLS_BUTTON = { payload: 'skills', text: { en: 'Skills', fr: 'Compétences' } };
const CONTACT_BUTTON = { payload: 'contact_simple', text: { en: 'Contact', fr: 'Contact' } };
const DEFAULT_INPUT: ChatInput = { data: {}, type: 'DEFAULT' };

const botText = (id: string, content: string): ServerMessage => ({ content, date: DATE, id, type: 'TEXT_RESPONSE' });

const newConversation = (conversationId: string): StartResponse => ({
  buttons: [],
  conversationId,
  input: null,
  responses: [],
  userId: 'user-1',
});

const welcome = (socket: ChatSocket) => {
  socket.sendResponses({
    buttons: [SKILLS_BUTTON, CONTACT_BUTTON],
    input: DEFAULT_INPUT,
    language: 'en',
    responses: [botText('init_response0', 'Hello, I am the assistant of Alex Martin.')],
  });
};

// says that it thinks, which the chat shows within 500 ms, then streams the answer, as llmResponse does
const answerWithLlm = (socket: ChatSocket) => {
  socket.sendResponses({ keepWaiting: true, responses: [botText('waiting_1', 'Let me think...')] });
  setTimeout(() => {
    const finishAnswer = streamAnswer(socket, {
      buttons: [SKILLS_BUTTON, CONTACT_BUTTON],
      input: DEFAULT_INPUT,
      responses: [
        {
          content: { isVerified: false, text: 'Alex goes hiking in the Alps.' },
          date: DATE,
          id: 'q2_response0',
          type: 'LLM_RESPONSE',
        },
      ],
    });
    finishAnswer();
  }, 600);
};

let api: FakeApi;

test.beforeEach(async () => {
  let conversationCount = 0;
  api = await startFakeApi({
    init: welcome,
    start: () => {
      conversationCount += 1;
      return newConversation(`conversation-${String(conversationCount)}`);
    },
    userMessage: (message, socket) => {
      const payload = message.type === 'DEFAULT' ? message.content.payload : undefined;
      if (payload === 'skills') {
        socket.sendResponses({
          buttons: [CONTACT_BUTTON],
          input: DEFAULT_INPUT,
          responses: [botText('q1_response0', 'Alex works with TypeScript and React.')],
        });
      } else if (payload === 'contact_simple') {
        socket.sendResponses({
          buttons: [],
          input: { data: {}, type: 'CONTACT_SIMPLE' },
          responses: [botText('q3_response0', 'Write your message below.')],
        });
      } else if (message.type === 'CONTACT_SIMPLE_SEND') {
        socket.sendResponses({
          buttons: [SKILLS_BUTTON],
          input: DEFAULT_INPUT,
          responses: [botText('q4_response0', 'Your message is on its way.')],
        });
      } else {
        answerWithLlm(socket);
      }
    },
  });
});

test.afterEach(async () => {
  await api.close();
});

const chat = (page: Page) => page.locator('#messages-container');

test('plays the reference conversation', async ({ page }) => {
  await page.goto('/?o=e2e');

  await expect(chat(page).getByText('Hello, I am the assistant of Alex Martin.')).toBeVisible();
  expect(api.startRequests.at(-1)).toMatchObject({ conversationId: null, language: 'en', origin: 'e2e', userId: null });

  // a button
  await page.getByRole('button', { name: 'Skills' }).click();
  await expect(chat(page).getByText('Alex works with TypeScript and React.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Skills' })).toHaveCount(0);

  // a free question, answered in streaming
  const input = page.getByRole('textbox', { name: 'Write a message to the chatbot' });
  await input.fill('What does Alex do on weekends?');
  await input.press('Enter');
  await expect(chat(page).getByText('What does Alex do on weekends?')).toBeVisible();
  await expect(chat(page).getByText('Let me think...')).toBeVisible();
  await expect(chat(page).getByText('Alex goes hiking in the Alps.')).toBeVisible();
  await expect(chat(page)).toContainText(/on weekends\?.*Let me think.*Alex goes hiking/s);
  expect(api.userMessages.at(-1)).toStrictEqual({
    content: { payload: '', text: 'What does Alex do on weekends?' },
    language: 'en',
    type: 'DEFAULT',
  });

  // the contact form
  await page.getByRole('button', { name: 'Contact' }).click();
  await page.getByRole('textbox', { name: 'Email' }).fill('sam@example.test');
  await page.getByRole('textbox', { name: 'Name' }).fill('Sam Visitor');
  await page.getByRole('textbox', { name: /body of your message/ }).fill('Are you available in January?');
  await page.getByRole('button', { exact: true, name: 'Send' }).click();
  await page.getByRole('button', { name: 'Yes' }).click();
  await expect(chat(page).getByText('Your message is on its way.')).toBeVisible();
  expect(api.userMessages.at(-1)).toStrictEqual({
    content: { body: 'Are you available in January?', email: 'sam@example.test', name: 'Sam Visitor' },
    language: 'en',
    type: 'CONTACT_SIMPLE_SEND',
  });
});

test('finds the conversation again after a reload', async ({ page }) => {
  await page.goto('/');
  await expect(chat(page).getByText('Hello, I am the assistant of Alex Martin.')).toBeVisible();

  api.handlers.start = (body) => ({
    ...newConversation(String(body['conversationId'])),
    buttons: [CONTACT_BUTTON],
    input: DEFAULT_INPUT,
    responses: [
      { ...botText('init_response0', 'Hello, I am the assistant of Alex Martin.'), isUser: false },
      {
        content: { content: { payload: 'skills', text: 'Skills' }, type: 'DEFAULT' },
        date: DATE,
        id: 'q1_user_message',
        isUser: true,
        type: 'USER_MESSAGE',
      },
      { ...botText('q1_response0', 'Alex works with TypeScript and React.'), isUser: false },
    ],
  });
  // every page load opens the conversation again: the server answers it with a new init message
  api.handlers.init = (socket) => {
    socket.sendResponses({ responses: [botText('reload_response0', 'Welcome back.')] });
  };
  await page.reload();

  await expect(chat(page).getByText('Welcome back.')).toBeVisible();

  await expect(chat(page).getByText('Alex works with TypeScript and React.')).toBeVisible();
  await expect(chat(page).getByText('Skills')).toBeVisible();
  expect(api.startRequests.at(-1)).toMatchObject({ conversationId: 'conversation-1', userId: 'user-1' });
});

test('starts a new conversation when the server restarts it', async ({ page }) => {
  await page.goto('/');
  await expect(chat(page).getByText('Hello, I am the assistant of Alex Martin.')).toBeVisible();
  await page.getByRole('button', { name: 'Skills' }).click();
  await expect(chat(page).getByText('Alex works with TypeScript and React.')).toBeVisible();

  const input = page.getByRole('textbox', { name: 'Write a message to the chatbot' });
  await input.fill('Start again');
  // the API restarts through an action of its intents: the fake server answers RESTART to anything
  api.handlers.userMessage = (_message, socket) => {
    socket.sendResponses({ responses: [{ date: DATE, id: 'q2_response0', type: 'RESTART' }] });
  };
  await input.press('Enter');

  await expect(chat(page).getByText('Alex works with TypeScript and React.')).toHaveCount(0);
  await expect(chat(page).getByText('Hello, I am the assistant of Alex Martin.')).toBeVisible();
  expect(api.startRequests.at(-1)).toMatchObject({ conversationId: null, userId: 'user-1' });
  await expect.poll(() => page.evaluate(() => localStorage.getItem('conversationId'))).toBe('"conversation-2"');
});

test('speaks French once the visitor picks it', async ({ page }) => {
  await page.goto('/');
  await expect(chat(page).getByText('Hello, I am the assistant of Alex Martin.')).toBeVisible();

  await page.getByRole('button', { name: '🇫🇷' }).click();

  await expect(page.getByRole('button', { name: 'Compétences' })).toBeVisible();
  const input = page.getByRole('textbox', { name: 'Ecrire un message au chatbot' });
  await input.fill('Que fait Alex le week-end ?');
  await input.press('Enter');
  await expect(chat(page).getByText('Alex goes hiking in the Alps.')).toBeVisible();
  expect(api.userMessages.at(-1)).toMatchObject({ language: 'fr' });
});
