/** An answer of the LLM: its text streams, then the timeline, the suggested replies and the form come together. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { ServerResponses } from '@cv-assistant/contract/payloads.ts';

import type { FakeApi } from './helpers/fakeApi.ts';

import { serverLlmText, serverText } from '../test/helpers/textMessages.ts';
import { ask, chat, chatInput, restart, sendButton, suggestedReply } from './helpers/chatPage.ts';
import { holdNextMessage, startFakeApi } from './helpers/fakeApi.ts';
import { LONG_SUGGESTED_REPLIES, TIMELINE } from './helpers/realisticApi.ts';
import { streamAnswer } from './helpers/streamedAnswer.ts';
import { testWith } from './helpers/test.ts';

const GREETING = 'Hello, I am the assistant of Alex Martin.';
const QUESTION = 'What is the career of Alex?';
const ANSWER = 'Alex built robots at Acme, then maps at Globex. Here is the whole career, year by year.';
const [SUGGESTED_REPLY] = LONG_SUGGESTED_REPLIES;

const CAREER: ServerResponses = {
  buttons: [
    { payload: 'contact_simple', text: { en: 'Contact', fr: 'Contact' } },
    ...LONG_SUGGESTED_REPLIES.map((text) => ({ text: { en: text, fr: text } })),
  ],
  input: { data: {}, type: 'DEFAULT' },
  responses: [serverLlmText('q1_response0', ANSWER), TIMELINE],
};

const test = testWith(() =>
  startFakeApi({
    init: (socket) => {
      socket.sendResponses({
        buttons: [{ payload: 'skills', text: { en: 'Skills', fr: 'Compétences' } }],
        responses: [serverText('init', GREETING)],
      });
    },
  }),
);

/** Opens the page, asks, and streams the text of the answer. Returns what ends it, with what comes after the text. */
async function openAndAsk(page: Page, api: FakeApi, question: string, answer = CAREER) {
  await page.goto('/');
  await expect(chat(page).getByText(GREETING)).toBeVisible();
  await expect(suggestedReply(page, 'Skills')).toBeVisible();
  const message = holdNextMessage(api);
  await ask(page, question);
  return streamAnswer(await message, answer);
}

test('streams the text, then shows the timeline and the replies that the LLM suggests', async ({ api, page }) => {
  const finishAnswer = await openAndAsk(page, api, QUESTION);

  // the visitor cannot send anything while the text streams
  const streamed = await chat(page).getByText(ANSWER).elementHandle();
  await chatInput(page).fill('Another question');
  await expect(sendButton(page)).toBeDisabled();
  await expect(suggestedReply(page, 'Skills')).toHaveCount(0);

  finishAnswer();
  await expect(chat(page).getByRole('heading', { name: 'Acme Robotics' })).toBeVisible();
  await expect(sendButton(page)).toBeEnabled();
  // the complete message is the same element: it does not fade in again
  await expect(chat(page).getByText(ANSWER)).toHaveCount(1);
  expect(await streamed.evaluate((element) => element.isConnected && element.textContent)).toBe(ANSWER);

  // a suggested reply goes to the server as if the visitor had typed it
  const nextMessage = holdNextMessage(api);
  await suggestedReply(page, SUGGESTED_REPLY).click();
  await expect(chat(page).getByText(SUGGESTED_REPLY)).toBeVisible();
  streamAnswer(await nextMessage, { responses: [serverLlmText('q2_response0', 'A robot that waters plants.')] });
  await expect(chat(page).getByText('A robot that waters plants.')).toBeVisible();
  expect(api.userMessages.at(-1)).toStrictEqual({
    content: { text: SUGGESTED_REPLY },
    language: 'en',
    type: 'DEFAULT',
  });
});

test('fits the longest replies in the width of a phone', async ({ api, page }) => {
  await page.setViewportSize({ height: 667, width: 375 });
  const finishAnswer = await openAndAsk(page, api, QUESTION);
  await expect(chat(page).getByText(ANSWER)).toBeVisible();

  finishAnswer();

  for (const text of LONG_SUGGESTED_REPLIES) {
    const button = suggestedReply(page, text);
    await button.evaluate((element) => {
      element.scrollIntoView({ inline: 'center' });
    });
    await expect(button).toBeInViewport({ ratio: 1 });
  }
});

test('keeps the end of a streamed answer out of the conversation started since', async ({ api, page }) => {
  const finishAnswer = await openAndAsk(page, api, QUESTION);
  await expect(chat(page).getByText(ANSWER)).toBeVisible();

  await restart(page);
  await expect(chat(page).getByText(ANSWER)).toHaveCount(0);
  await expect(chat(page).getByText(GREETING)).toBeVisible();
  finishAnswer();
  await api.waitForMessagesInFlight();

  await expect(chat(page).getByText(ANSWER)).toHaveCount(0);
  await expect(suggestedReply(page, 'Skills')).toBeEnabled();
  await expect(suggestedReply(page, SUGGESTED_REPLY)).toHaveCount(0);
});

test('opens the contact form once the answer is complete', async ({ api, page }) => {
  const invitation = 'Write your message to Alex below.';
  const finishAnswer = await openAndAsk(page, api, 'I want to write to Alex', {
    buttons: [],
    input: { data: {}, type: 'CONTACT_SIMPLE' },
    responses: [serverLlmText('q1_response0', invitation)],
  });

  await expect(chat(page).getByText(invitation)).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveCount(0);

  finishAnswer();
  await expect(page.getByRole('textbox', { name: 'Name' })).toBeFocused();
  await expect(chat(page).getByText(invitation)).toHaveCount(1);
  await expect(sendButton(page)).toBeEnabled();
});
