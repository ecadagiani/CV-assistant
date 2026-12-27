/** A whole conversation, from the welcome to the contact form, then what the visitor finds after a reload. */
import { expect } from '@playwright/test';

import type { ChatInput } from '@cv-assistant/contract/payloads.ts';

import type { ChatSocket } from './helpers/fakeApi.ts';

import { DATE, serverLlmText, serverText } from '../test/helpers/textMessages.ts';
import { ask, chat, sendButton, suggestedReply } from './helpers/chatPage.ts';
import { startFakeApi } from './helpers/fakeApi.ts';
import { pastMessages, pastText, serveHistory } from './helpers/pastConversation.ts';
import { streamAnswer } from './helpers/streamedAnswer.ts';
import { testWith } from './helpers/test.ts';

const GREETING = 'Hello, I am the assistant of Alex Martin.';
const SKILLS_ANSWER = 'Alex works with TypeScript and React.';
const LLM_QUESTION = 'What does Alex do on weekends?';
const LLM_ANSWER = 'Alex goes hiking in the Alps.';

const SKILLS_BUTTON = { payload: 'skills', text: { en: 'Skills', fr: 'Compétences' } };
const CONTACT_BUTTON = { payload: 'contact_simple', text: { en: 'Contact', fr: 'Contact' } };
const DEFAULT_INPUT: ChatInput = { data: {}, type: 'DEFAULT' };

const greet = (socket: ChatSocket) => {
  socket.sendResponses({
    buttons: [SKILLS_BUTTON, CONTACT_BUTTON],
    input: DEFAULT_INPUT,
    language: 'en',
    responses: [serverText('init_response0', GREETING)],
  });
};

/** Asks the visitor to wait, then streams the answer, as the API does when the LLM answers. */
const answerWithLlm = (socket: ChatSocket) => {
  socket.sendResponses({
    keepWaiting: true,
    responses: [{ ...serverText('waiting_1', 'Let me think...'), noDelay: true }],
  });
  setTimeout(() => {
    const finishAnswer = streamAnswer(socket, {
      buttons: [SKILLS_BUTTON, CONTACT_BUTTON],
      input: DEFAULT_INPUT,
      responses: [serverLlmText('q2_response0', LLM_ANSWER)],
    });
    finishAnswer();
  }, 300);
};

const test = testWith(() => {
  let conversationCount = 0;
  return startFakeApi({
    init: greet,
    start: () => {
      conversationCount += 1;
      return {
        buttons: [],
        conversationId: `conversation-${String(conversationCount)}`,
        input: null,
        responses: [],
        userSecret: 'secret-1',
      };
    },
    userMessage: (message, socket) => {
      const payload = message.type === 'DEFAULT' ? message.content.payload : undefined;
      if (payload === 'skills') {
        socket.sendResponses({
          buttons: [CONTACT_BUTTON],
          input: DEFAULT_INPUT,
          responses: [serverText('q1_response0', SKILLS_ANSWER)],
        });
      } else if (payload === 'contact_simple') {
        socket.sendResponses({
          buttons: [],
          input: { data: {}, type: 'CONTACT_SIMPLE' },
          responses: [serverText('q3_response0', 'Write your message below.')],
        });
      } else if (message.type === 'CONTACT_SIMPLE_SEND') {
        socket.sendResponses({
          buttons: [SKILLS_BUTTON],
          input: DEFAULT_INPUT,
          responses: [serverText('q4_response0', 'Your message is on its way.')],
        });
      } else {
        answerWithLlm(socket);
      }
    },
  });
});

test('holds a whole conversation, from the welcome to a message sent with the contact form', async ({ api, page }) => {
  await test.step('the welcome', async () => {
    await page.goto('/?o=e2e');

    await expect(chat(page).getByText(GREETING)).toBeVisible();
    expect(api.startRequests.at(-1)).toMatchObject({
      conversationId: null,
      language: 'en',
      origin: 'e2e',
      userSecret: null,
    });
  });

  await test.step('a suggested reply', async () => {
    await suggestedReply(page, 'Skills').click();

    await expect(chat(page).getByText(SKILLS_ANSWER)).toBeVisible();
    await expect(suggestedReply(page, 'Skills')).toHaveCount(0);
  });

  await test.step('a typed question, whose answer is streamed', async () => {
    await ask(page, LLM_QUESTION);

    await expect(chat(page).getByText(LLM_QUESTION)).toBeVisible();
    await expect(chat(page).getByText('Let me think...')).toBeVisible();
    await expect(chat(page).getByText(LLM_ANSWER)).toBeVisible();
    await expect(chat(page)).toContainText(/on weekends\?.*Let me think.*Alex goes hiking/s);
    expect(api.userMessages.at(-1)).toStrictEqual({
      content: { payload: '', text: LLM_QUESTION },
      language: 'en',
      type: 'DEFAULT',
    });
  });

  await test.step('the contact form', async () => {
    await suggestedReply(page, 'Write to Eden').click();
    await page.getByRole('textbox', { name: 'Name' }).fill('Sam Visitor');
    await page.getByRole('textbox', { name: 'Email address' }).fill('sam@example.test');
    await page.getByRole('textbox', { name: 'Message' }).fill('Are you available in January?');
    await sendButton(page).click();

    await expect(chat(page).getByText('Your message is on its way.')).toBeVisible();
    expect(api.userMessages.at(-1)).toStrictEqual({
      content: { body: 'Are you available in January?', email: 'sam@example.test', name: 'Sam Visitor' },
      language: 'en',
      type: 'CONTACT_SIMPLE_SEND',
    });
  });
});

test('restores the conversation after a reload', async ({ api, page }) => {
  await page.goto('/');
  await expect(chat(page).getByText(GREETING)).toBeVisible();
  const exchange = { answers: [pastText('q1_response0', SKILLS_ANSWER)], question: 'Skills' };
  serveHistory(api, pastMessages(pastText('init_response0', GREETING), [[exchange], []]), [CONTACT_BUTTON]);

  await page.reload();

  await expect(suggestedReply(page, 'Write to Eden')).toBeEnabled();
  await expect(chat(page).getByText(SKILLS_ANSWER)).toBeVisible();
  await expect(chat(page).getByText('Skills')).toBeVisible();
  expect(api.startRequests.at(-1)).toMatchObject({ conversationId: 'conversation-1', userSecret: 'secret-1' });
});

test('starts a new conversation when the server asks for a restart', async ({ api, page }) => {
  await page.goto('/');
  await expect(chat(page).getByText(GREETING)).toBeVisible();
  await suggestedReply(page, 'Skills').click();
  await expect(chat(page).getByText(SKILLS_ANSWER)).toBeVisible();
  api.handlers.userMessage = (_message, socket) => {
    socket.sendResponses({ responses: [{ date: DATE, id: 'q2_response0', type: 'RESTART' }] });
  };

  await ask(page, 'Start again');

  await expect(chat(page).getByText(SKILLS_ANSWER)).toHaveCount(0);
  await expect(chat(page).getByText(GREETING)).toBeVisible();
  expect(api.startRequests.at(-1)).toMatchObject({ conversationId: null, userSecret: 'secret-1' });
  await expect.poll(() => page.evaluate(() => localStorage.getItem('conversationId'))).toBe('"conversation-2"');
});

test('speaks French once the visitor picks it', async ({ api, page }) => {
  await page.goto('/');
  await expect(chat(page).getByText(GREETING)).toBeVisible();

  await page.getByRole('radio', { name: 'Français' }).check();
  await expect(suggestedReply(page, 'Compétences')).toBeVisible();

  const input = page.getByRole('textbox', { name: 'Votre question' });
  await input.fill('Que fait Alex le week-end ?');
  await input.press('Enter');
  await expect(chat(page).getByText(LLM_ANSWER)).toBeVisible();
  expect(api.userMessages.at(-1)).toMatchObject({ language: 'fr' });
});
