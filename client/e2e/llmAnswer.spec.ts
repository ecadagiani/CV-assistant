/**
 * The answer that the LLM writes, played in Chromium against the real client: its text streams, then its layouts, the
 * replies it proposes and the form it opens come together.
 */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { ServerMessage, ServerResponses } from '@cv-assistant/contract/payloads.ts';

import type { FakeApi } from './fakeApi.ts';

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

const chat = (page: Page) => page.locator('#messages-container');
const chatInput = (page: Page) => page.getByRole('textbox', { name: 'Write a message to the chatbot' });

async function ask(page: Page, question: string) {
  await page.goto('/');
  await expect(chat(page).getByText(WELCOME)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Skills' })).toBeVisible();
  await chatInput(page).fill(question);
  await chatInput(page).press('Enter');
}

test('streams the text, then shows the timeline and the replies that the LLM proposes', async ({ page }) => {
  await ask(page, QUESTION);

  // while the text streams: no reply to click, and nothing to send
  const streamed = await chat(page).getByText(ANSWER).elementHandle();
  await chatInput(page).fill('Another question');
  await expect(page.getByRole('button', { name: 'Send a message to the chatbot' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Skills' })).toHaveCount(0);

  finishAnswer();
  await expect(chat(page).getByRole('heading', { name: 'Acme Robotics' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send a message to the chatbot' })).toBeEnabled();
  // the complete message replaced the text in the same bubble, without playing its entrance again
  await expect(chat(page).getByText(ANSWER)).toHaveCount(1);
  expect(await streamed.evaluate((element) => element.isConnected && element.textContent)).toBe(ANSWER);

  // a reply is sent as if the visitor had typed it
  api.handlers.userMessage = (_message, socket) => {
    finishAnswer = streamAnswer(socket, { responses: [llmText('q2_response0', 'A robot that waters plants.')] });
  };
  await page.getByRole('button', { name: FIRST_REPLY }).click();
  await expect(chat(page).getByText(FIRST_REPLY)).toBeVisible();
  await expect(chat(page).getByText('A robot that waters plants.')).toBeVisible();
  expect(api.userMessages.at(-1)).toStrictEqual({ content: { text: FIRST_REPLY }, language: 'en', type: 'DEFAULT' });
});

test('fits each long reply in the width of a phone', async ({ page }) => {
  await page.setViewportSize({ height: 667, width: 375 });
  await ask(page, QUESTION);
  await expect(chat(page).getByText(ANSWER)).toBeVisible();
  finishAnswer();

  for (const reply of [FIRST_REPLY, SECOND_REPLY]) {
    const button = page.getByRole('button', { name: reply });
    await button.evaluate((element) => {
      element.scrollIntoView({ inline: 'center' });
    });
    await expect(button).toBeInViewport({ ratio: 1 });
  }
});

/** Asks a question whose answer, longer than the screen, has streamed to its end. */
async function askForLongAnswer(page: Page) {
  api.handlers.userMessage = (_message, socket) => {
    const lines = Array.from({ length: 40 }, () => 'Line.').join('\n\n');
    finishAnswer = streamAnswer(socket, { ...CAREER, responses: [llmText('q1_response0', `${lines}\n\nThe end.`)] });
  };
  await ask(page, QUESTION);
  await expect(chat(page).getByText('The end.')).toBeInViewport();
}

const scrollTop = (page: Page) => page.locator('#message-list').evaluate((element) => element.scrollTop);
const distanceToEnd = (page: Page) =>
  page.locator('#message-list').evaluate((element) => element.scrollHeight - element.clientHeight - element.scrollTop);

test('keeps the end of the answer above the replies', async ({ page }) => {
  await askForLongAnswer(page);
  finishAnswer();

  const reply = page.getByRole('button', { name: FIRST_REPLY });
  await expect(reply).toBeVisible();
  await expect(async () => {
    const end = await chat(page).getByText('The end.').boundingBox();
    const replies = await reply.boundingBox();
    expect((end?.y ?? Infinity) + (end?.height ?? 0)).toBeLessThan(replies?.y ?? 0);
  }).toPass({ timeout: 3000 });
});

test('leaves the visitor where they read when the answer ends', async ({ page }) => {
  await askForLongAnswer(page);
  // the smooth scroll that follows the text would go on after the jump to the top. It can stop 1 px above the end:
  // scrollTop has decimals, the two heights are rounded
  await expect.poll(() => distanceToEnd(page)).toBeLessThanOrEqual(1);
  await page.locator('#message-list').evaluate((element) => {
    element.scrollTo({ behavior: 'instant', top: 0 });
  });
  finishAnswer();

  await expect(page.getByRole('button', { name: FIRST_REPLY })).toBeVisible();
  // longer than the smooth scroll that would pull the visitor to the end
  await page.waitForTimeout(1000);
  expect(await scrollTop(page)).toBe(0);
});

/** Asks a question whose answer, several screens long, streams for a few seconds, and waits until it scrolls. */
async function askForSlowAnswer(page: Page) {
  const lines = Array.from({ length: 80 }, (_line, index) => `Line ${String(index + 1)}.`).join('\n\n');
  api.handlers.userMessage = (_message, socket) => {
    streamAnswer(socket, { responses: [llmText('q1_response0', `${lines}\n\nR&D.`)] }, 40);
    finishAnswer = () => {
      // the API escapes the complete text, which differs from the streamed one
      const responses = [llmText('q1_response0', `${lines}\n\nR&amp;D.`)];
      socket.sendResponses({ ...CAREER, completesResponseId: 'q1_response0', responses });
    };
  };
  await ask(page, QUESTION);
  await expect.poll(() => scrollTop(page)).toBeGreaterThan(300);
}

test('leaves the visitor who scrolls up while the answer streams where they read', async ({ page }) => {
  await askForSlowAnswer(page);
  await page.locator('#message-list').hover();
  // one notch of the wheel, much less than half a screen. A chunk that arrives just after it can cancel it: try again
  await expect(async () => {
    await page.mouse.wheel(0, -100);
    await expect.poll(() => distanceToEnd(page), { timeout: 500 }).toBeGreaterThan(90);
  }).toPass();
  // the end goes away from them
  await expect.poll(() => distanceToEnd(page)).toBeGreaterThan(400);
  const top = await scrollTop(page);

  await expect(chat(page).getByText('R&D.')).toBeAttached();
  finishAnswer();
  await expect(page.getByRole('button', { name: FIRST_REPLY })).toBeVisible();
  // longer than the smooth scroll that would pull the visitor to the end
  await page.waitForTimeout(1000);
  expect(await scrollTop(page)).toBe(top);
});

test('follows a long answer to its end for a visitor who touches nothing', async ({ page }) => {
  await askForSlowAnswer(page);
  await expect(chat(page).getByText('R&D.')).toBeInViewport();
  finishAnswer();

  await expect(page.getByRole('button', { name: FIRST_REPLY })).toBeVisible();
  await expect.poll(() => distanceToEnd(page)).toBeLessThanOrEqual(1);
  await expect(chat(page).getByText('R&D.')).toBeInViewport();
});

test('keeps an answer out of the conversation that starts after a reset', async ({ page }) => {
  await ask(page, QUESTION);
  await expect(chat(page).getByText(ANSWER)).toBeVisible();

  await page.getByRole('button', { name: 'settings' }).click();
  await page.getByRole('button', { name: 'reset' }).click();
  await expect(chat(page).getByText(ANSWER)).toHaveCount(0);
  await expect(chat(page).getByText(WELCOME)).toBeVisible();
  finishAnswer();
  await api.roundTrip();

  await expect(chat(page).getByText(ANSWER)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Skills' })).toBeEnabled();
  await expect(page.getByRole('button', { name: FIRST_REPLY })).toHaveCount(0);
});

test('opens the contact form once its text is complete', async ({ page }) => {
  api.handlers.userMessage = (_message, socket) => {
    finishAnswer = streamAnswer(socket, {
      buttons: [],
      input: { data: {}, type: 'CONTACT_SIMPLE' },
      responses: [llmText('q1_response0', 'Write your message to Alex below.')],
    });
  };
  await ask(page, 'I want to write to Alex');

  await expect(chat(page).getByText('Write your message to Alex below.')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Email' })).toHaveCount(0);

  finishAnswer();
  await expect(page.getByRole('textbox', { name: 'Email' })).toBeFocused();
  await expect(chat(page).getByText('Write your message to Alex below.')).toHaveCount(1);
  await expect(page.getByRole('button', { exact: true, name: 'Send' })).toBeEnabled();
});
