/**
 * The answer that the LLM writes, played against the real client: its text streams, then its layouts, the
 * replies it proposes and the form it opens come together.
 */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { ServerMessage, ServerResponses } from '@cv-assistant/contract/payloads.ts';

import type { FakeApi } from './fakeApi.ts';

import { ask, chat, chatInput, reply, restart, sendButton } from './chatPage.ts';
import { startFakeApi, streamAnswer } from './fakeApi.ts';

const DATE = '2026-12-07T10:00:00.000Z';
const WELCOME = 'Hello, I am the assistant of Alex Martin.';
const QUESTION = 'What is the career of Alex?';
const ANSWER = 'Alex built robots at Acme, then maps at Globex. Here is the whole career, year by year.';
// replies of the longest length that the API accepts, 60 characters
const FIRST_REPLY = 'What did Alex build at Acme Robotics between 2018 and 2022 ?';
const SECOND_REPLY = 'Which technologies does Alex use every day at work nowadays?';

const llmText = (id: string, text: string): ServerMessage => ({
  content: { isVerified: false, text },
  date: DATE,
  id,
  type: 'LLM_RESPONSE',
});

const TIMELINE: ServerMessage = {
  content: {
    events: [
      {
        end: '2022-02-01T00:00:00.000Z',
        id: 'acme',
        start: '2018-09-01T00:00:00.000Z',
        text: 'Alex built fictional robots.',
        timelinePosition: 1,
        title: 'Acme Robotics',
      },
    ],
  },
  date: DATE,
  id: 'q1_response1',
  noScroll: true,
  type: 'TIMELINE',
};

const CAREER: ServerResponses = {
  buttons: [
    { payload: 'contact_simple', text: { en: 'Contact', fr: 'Contact' } },
    ...[FIRST_REPLY, SECOND_REPLY].map((text) => ({ text: { en: text, fr: text } })),
  ],
  input: { data: {}, type: 'DEFAULT' },
  responses: [llmText('q1_response0', ANSWER), TIMELINE],
};

let api: FakeApi;
/** Ends the answer that streams. */
let finishAnswer: () => void;

test.beforeEach(async () => {
  api = await startFakeApi({
    init: (socket) => {
      socket.sendResponses({
        buttons: [{ payload: 'skills', text: { en: 'Skills', fr: 'Compétences' } }],
        responses: [{ content: WELCOME, date: DATE, id: 'init', type: 'TEXT_RESPONSE' }],
      });
    },
    start: () => ({ conversationId: 'conversation-1', responses: [], userId: 'user-1' }),
    userMessage: (_message, socket) => {
      finishAnswer = streamAnswer(socket, CAREER);
    },
  });
});

test.afterEach(async () => {
  await api.close();
});

/** Opens the page, then asks a first question. */
async function openAndAsk(page: Page, question: string) {
  await page.goto('/');
  await expect(chat(page).getByText(WELCOME)).toBeVisible();
  await expect(reply(page, 'Skills')).toBeVisible();
  await ask(page, question);
}

test('streams the text, then shows the timeline and the replies that the LLM proposes', async ({ page }) => {
  await openAndAsk(page, QUESTION);

  // while the text streams: no reply to click, and nothing to send
  const streamed = await chat(page).getByText(ANSWER).elementHandle();
  await chatInput(page).fill('Another question');
  await expect(sendButton(page)).toBeDisabled();
  await expect(reply(page, 'Skills')).toHaveCount(0);

  finishAnswer();
  await expect(chat(page).getByRole('heading', { name: 'Acme Robotics' })).toBeVisible();
  await expect(sendButton(page)).toBeEnabled();
  // the complete message replaced the text in the same bubble, without playing its entrance again
  await expect(chat(page).getByText(ANSWER)).toHaveCount(1);
  expect(await streamed.evaluate((element) => element.isConnected && element.textContent)).toBe(ANSWER);

  // a reply is sent as if the visitor had typed it
  api.handlers.userMessage = (_message, socket) => {
    finishAnswer = streamAnswer(socket, { responses: [llmText('q2_response0', 'A robot that waters plants.')] });
  };
  await reply(page, FIRST_REPLY).click();
  await expect(chat(page).getByText(FIRST_REPLY)).toBeVisible();
  await expect(chat(page).getByText('A robot that waters plants.')).toBeVisible();
  expect(api.userMessages.at(-1)).toStrictEqual({ content: { text: FIRST_REPLY }, language: 'en', type: 'DEFAULT' });
});

test('fits each long reply in the width of a phone', async ({ page }) => {
  await page.setViewportSize({ height: 667, width: 375 });
  await openAndAsk(page, QUESTION);
  await expect(chat(page).getByText(ANSWER)).toBeVisible();
  finishAnswer();

  for (const text of [FIRST_REPLY, SECOND_REPLY]) {
    const button = reply(page, text);
    await button.evaluate((element) => {
      element.scrollIntoView({ inline: 'center' });
    });
    await expect(button).toBeInViewport({ ratio: 1 });
  }
});

test('keeps an answer out of the conversation that starts after a reset', async ({ page }) => {
  await openAndAsk(page, QUESTION);
  await expect(chat(page).getByText(ANSWER)).toBeVisible();

  await restart(page);
  await expect(chat(page).getByText(ANSWER)).toHaveCount(0);
  await expect(chat(page).getByText(WELCOME)).toBeVisible();
  finishAnswer();
  await api.roundTrip();

  await expect(chat(page).getByText(ANSWER)).toHaveCount(0);
  await expect(reply(page, 'Skills')).toBeEnabled();
  await expect(reply(page, FIRST_REPLY)).toHaveCount(0);
});

test('opens the contact form once its text is complete', async ({ page }) => {
  api.handlers.userMessage = (_message, socket) => {
    finishAnswer = streamAnswer(socket, {
      buttons: [],
      input: { data: {}, type: 'CONTACT_SIMPLE' },
      responses: [llmText('q1_response0', 'Write your message to Alex below.')],
    });
  };
  await openAndAsk(page, 'I want to write to Alex');

  await expect(chat(page).getByText('Write your message to Alex below.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Email' })).toHaveCount(0);

  finishAnswer();
  await expect(page.getByRole('textbox', { name: 'Email' })).toBeFocused();
  await expect(chat(page).getByText('Write your message to Alex below.')).toHaveCount(1);
  await expect(page.getByRole('button', { exact: true, name: 'Send' })).toBeEnabled();
});
