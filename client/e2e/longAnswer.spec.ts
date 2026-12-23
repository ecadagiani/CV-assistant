/**
 * The scroll of the conversation around a streamed answer, played against the real client: an answer that fits in the
 * page is followed to its end, a longer one is read from its question, and a visitor who scrolls up stays there.
 */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { ServerResponses } from '@cv-assistant/contract/payloads.ts';

import type { FakeApi } from './fakeApi.ts';

import { ask, chat, reply } from './chatPage.ts';
import { startFakeApi, streamAnswer } from './fakeApi.ts';
import { distanceToEnd, readMask, scrollTop, wheel } from './scroll.ts';

const DATE = '2026-12-07T10:00:00.000Z';
const WELCOME = 'Hello, I am the assistant of Alex Martin.';
const FIRST_QUESTION = 'What is the career of Alex?';
const QUESTION = 'How does Alex build a robot?';
// as long as the API accepts, so that they take two rows
const REPLIES = [
  'What did Alex build at Acme Robotics between 2018 and 2022 ?',
  'Which technologies does Alex use every day at work nowadays?',
];
const [REPLY = ''] = REPLIES;

const withReplies = (id: string, text: string): ServerResponses => ({
  buttons: REPLIES.map((content) => ({ text: { en: content, fr: content } })),
  input: { data: {}, type: 'DEFAULT' },
  responses: [{ content: { isVerified: false, text }, date: DATE, id, type: 'LLM_RESPONSE' }],
});

/** A text of this number of lines, then a last one. */
const lines = (name: string, count: number, last: string) =>
  [...Array.from({ length: count }, (_line, index) => `${name} ${String(index + 1)}.`), last].join('\n\n');

let api: FakeApi;
/** Ends the answer that streams. */
let finishAnswer: () => void;

test.beforeEach(async ({ page }) => {
  api = await startFakeApi({
    init: (socket) => {
      socket.sendResponses({ responses: [{ content: WELCOME, date: DATE, id: 'init', type: 'TEXT_RESPONSE' }] });
    },
    start: () => ({ conversationId: 'conversation-1', responses: [], userId: 'user-1' }),
    // the answer to the first question makes the conversation longer than the page
    userMessage: (_message, socket) => {
      finishAnswer = streamAnswer(socket, withReplies('q1_response0', lines('Line', 20, 'The end.')));
    },
  });
  await page.goto('/');
  await expect(chat(page).getByText(WELCOME)).toBeVisible();
  await ask(page, FIRST_QUESTION);
  await expect(chat(page).getByText('The end.')).toBeAttached();
  finishAnswer();
  await expect(reply(page, REPLY)).toBeVisible();
});

test.afterEach(async () => {
  await api.close();
});

/** Waits for the replies, then longer than the smooth scroll that would move the page. */
async function expectReplies(page: Page) {
  await expect(reply(page, REPLY)).toBeVisible();
  await page.waitForTimeout(1000);
}

/** Asks a question whose answer fits in the page, waits until it has streamed, and gives its last line. */
async function askForShortAnswer(page: Page) {
  api.handlers.userMessage = (_message, socket) => {
    finishAnswer = streamAnswer(socket, withReplies('q2_response0', lines('Step', 3, 'The last line.')));
  };
  await ask(page, QUESTION);
  const lastLine = chat(page).getByText('The last line.');
  await expect(lastLine).toBeInViewport();
  return lastLine;
}

test('keeps the end of an answer that fits in the page above the replies', async ({ page }) => {
  const lastLine = await askForShortAnswer(page);
  await expect(reply(page, REPLY)).toHaveCount(0);
  await expect.poll(() => distanceToEnd(page)).toBeLessThanOrEqual(1);
  finishAnswer();

  await expect(reply(page, REPLY)).toBeVisible();
  await expect(async () => {
    const end = await lastLine.boundingBox();
    const replies = await reply(page, REPLY).boundingBox();
    expect((end?.y ?? Infinity) + (end?.height ?? 0)).toBeLessThan(replies?.y ?? 0);
  }).toPass({ timeout: 3000 });
});

/**
 * Asks a question whose answer, several screens long, streams for a few seconds, and waits until the page has scrolled
 * to the question: only the text under it still grows.
 */
async function askForSlowAnswer(page: Page) {
  const text = lines('Step', 80, 'R&D.');
  api.handlers.userMessage = (_message, socket) => {
    streamAnswer(socket, withReplies('q2_response0', text), 40);
    finishAnswer = () => {
      // the API escapes the complete text, which differs from the streamed one
      const answer = withReplies('q2_response0', text.replace('&', '&amp;'));
      socket.sendResponses({ ...answer, completesResponseId: 'q2_response0' });
    };
  };
  await ask(page, QUESTION);
  await expect(chat(page).getByText('Step 30.')).toBeAttached();
  await expect.poll(() => distanceToEnd(page)).toBeGreaterThan(50);
}

const theEnd = (page: Page) => chat(page).getByText('R&D.');

test('keeps a long answer on its question, and moves no line of it while it grows', async ({ page }) => {
  await askForSlowAnswer(page);
  const firstLine = chat(page).getByText('Step 1.', { exact: true });
  const place = await firstLine.boundingBox();
  // nothing hides the question at the top of the page
  const question = await chat(page).getByText(QUESTION).boundingBox();
  expect(question?.y).toBeGreaterThanOrEqual((await readMask(page)).clear);

  await expect(theEnd(page)).toBeAttached();
  expect(await firstLine.boundingBox()).toStrictEqual(place);
  finishAnswer();

  await expectReplies(page);
  expect(await firstLine.boundingBox()).toStrictEqual(place);
  await expect(theEnd(page)).not.toBeInViewport();
});

test('leaves the visitor who scrolls up while the answer streams where they read', async ({ page }) => {
  await askForSlowAnswer(page);
  const followed = await scrollTop(page);
  const top = await wheel(page, -100); // one notch
  expect(top).toBeLessThan(followed);
  await expect(theEnd(page)).toHaveCount(0);

  await expect(theEnd(page)).toBeAttached();
  finishAnswer();
  await expectReplies(page);
  expect(await scrollTop(page)).toBe(top);
});

test('leads the visitor who scrolled up back to the question of the answer that grew', async ({ page }) => {
  await askForSlowAnswer(page);
  const top = await scrollTop(page);
  await wheel(page, -5000);
  const wayDown = page.getByRole('button', { name: 'New answer' });
  await expect(wayDown).toBeVisible();

  await expect(theEnd(page)).toBeAttached();
  finishAnswer();
  await expectReplies(page);
  expect(await scrollTop(page)).toBe(0);

  await wayDown.click();
  // the chat does not move for 1 px
  await expect.poll(async () => Math.abs((await scrollTop(page)) - top)).toBeLessThanOrEqual(1);
  await expect(chat(page).getByText(QUESTION)).toBeInViewport();
  await expect(wayDown).toHaveCount(0);
});

test('names the way down after an answer that the visitor has already seen', async ({ page }) => {
  await askForShortAnswer(page);
  finishAnswer();
  await expectReplies(page);

  await wheel(page, -5000);

  await expect(page.getByRole('button', { name: 'Latest answer' })).toBeVisible();
});
