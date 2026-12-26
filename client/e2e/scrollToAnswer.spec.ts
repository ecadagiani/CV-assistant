/** Where the chat scrolls while an answer streams: to the end of a short one, to the question of a long one. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { ServerResponses } from '@cv-assistant/contract/payloads.ts';

import type { FakeApi } from './helpers/fakeApi.ts';

import { serverLlmText, serverText } from '../test/helpers/textMessages.ts';
import { ask, chat, latestAnswerButton, suggestedReply } from './helpers/chatPage.ts';
import { holdNextMessage, startFakeApi } from './helpers/fakeApi.ts';
import { LONG_SUGGESTED_REPLIES } from './helpers/realisticApi.ts';
import { distanceToEnd, readVeil, scrollTop, wheel } from './helpers/scroll.ts';
import { streamAnswer } from './helpers/streamedAnswer.ts';
import { testWith } from './helpers/test.ts';

const GREETING = 'Hello, I am the assistant of Alex Martin.';
const FIRST_QUESTION = 'What is the career of Alex?';
const QUESTION = 'How does Alex build a robot?';
const [SUGGESTED_REPLY] = LONG_SUGGESTED_REPLIES;

/** The suggested replies take two rows: they come with the end of the answer, and leave less height to the chat. */
const withSuggestedReplies = (id: string, text: string): ServerResponses => ({
  buttons: LONG_SUGGESTED_REPLIES.map((content) => ({ text: { en: content, fr: content } })),
  input: { data: {}, type: 'DEFAULT' },
  responses: [serverLlmText(id, text)],
});

/** "Step 1.", "Step 2."… up to this count, then a last line. */
const lines = (name: string, count: number, last: string) =>
  [...Array.from({ length: count }, (_line, index) => `${name} ${String(index + 1)}.`), last].join('\n\n');

const test = testWith(() =>
  startFakeApi({
    init: (socket) => {
      socket.sendResponses({ responses: [serverText('init', GREETING)] });
    },
  }),
);

/** A first exchange, which makes the conversation longer than the page. */
test.beforeEach(async ({ api, page }) => {
  await page.goto('/');
  await expect(chat(page).getByText(GREETING)).toBeVisible();
  const message = holdNextMessage(api);
  await ask(page, FIRST_QUESTION);
  const answer = withSuggestedReplies('q1_response0', lines('Line', 20, 'The end.'));
  const finishAnswer = streamAnswer(await message, answer);
  await expect(chat(page).getByText('The end.')).toBeAttached();
  finishAnswer();
  await expect(suggestedReply(page, SUGGESTED_REPLY)).toBeVisible();
});

/** Waits for the suggested replies, then for the smooth scroll that could follow them. */
async function waitForSuggestedReplies(page: Page) {
  await expect(suggestedReply(page, SUGGESTED_REPLY)).toBeVisible();
  await page.waitForTimeout(1000);
}

/** Asks a question whose answer fits in the page, and waits until its text has streamed. */
async function askForShortAnswer(page: Page, api: FakeApi) {
  const message = holdNextMessage(api);
  await ask(page, QUESTION);
  const answer = withSuggestedReplies('q2_response0', lines('Step', 3, 'The last line.'));
  const finishAnswer = streamAnswer(await message, answer);
  const lastLine = chat(page).getByText('The last line.');
  await expect(lastLine).toBeInViewport();
  return { finishAnswer, lastLine };
}

/**
 * Asks a question whose answer, several pages long, streams for a few seconds. Waits until the page stands at the
 * question: from then on, only the text under the page grows.
 */
async function askForSlowAnswer(page: Page, api: FakeApi) {
  const message = holdNextMessage(api);
  await ask(page, QUESTION);
  const answer = withSuggestedReplies('q2_response0', lines('Step', 80, 'R&D.'));
  const finishAnswer = streamAnswer(await message, answer, 40); // ms between two words
  await expect(chat(page).getByText('Step 30.')).toBeAttached();
  await expect.poll(() => distanceToEnd(page)).toBeGreaterThan(50);
  return finishAnswer;
}

const lastLineOfSlowAnswer = (page: Page) => chat(page).getByText('R&D.');

test('shows the end of an answer that fits in the page, above the replies', async ({ api, page }) => {
  const { finishAnswer, lastLine } = await askForShortAnswer(page, api);
  await expect(suggestedReply(page, SUGGESTED_REPLY)).toHaveCount(0);
  await expect.poll(() => distanceToEnd(page)).toBeLessThanOrEqual(1);

  finishAnswer();

  await expect(suggestedReply(page, SUGGESTED_REPLY)).toBeVisible();
  await expect(async () => {
    const end = await lastLine.boundingBox();
    const replies = await suggestedReply(page, SUGGESTED_REPLY).boundingBox();
    expect((end?.y ?? Infinity) + (end?.height ?? 0)).toBeLessThan(replies?.y ?? 0);
  }).toPass({ timeout: 3000 });
});

test('stays at the question of a long answer, and moves no line while it grows', async ({ api, page }) => {
  const finishAnswer = await askForSlowAnswer(page, api);
  const firstLine = chat(page).getByText('Step 1.', { exact: true });
  const place = await firstLine.boundingBox();
  // the veil at the top of the conversation does not cover the question
  const question = await chat(page).getByText(QUESTION).boundingBox();
  expect(question?.y).toBeGreaterThanOrEqual((await readVeil(page)).clearFrom);

  await expect(lastLineOfSlowAnswer(page)).toBeAttached();
  expect(await firstLine.boundingBox()).toStrictEqual(place);

  finishAnswer();
  await waitForSuggestedReplies(page);
  expect(await firstLine.boundingBox()).toStrictEqual(place);
  await expect(lastLineOfSlowAnswer(page)).not.toBeInViewport();
});

test('does not move a visitor who scrolls up while the answer streams', async ({ api, page }) => {
  const finishAnswer = await askForSlowAnswer(page, api);
  const topOfQuestion = await scrollTop(page);
  const top = await wheel(page, -100); // one notch
  expect(top).toBeLessThan(topOfQuestion);
  await expect(lastLineOfSlowAnswer(page)).toHaveCount(0);

  await expect(lastLineOfSlowAnswer(page)).toBeAttached();
  finishAnswer();
  await waitForSuggestedReplies(page);

  expect(await scrollTop(page)).toBe(top);
});

test('takes a visitor who scrolled up back to the question of the answer that grew', async ({ api, page }) => {
  const finishAnswer = await askForSlowAnswer(page, api);
  const topOfQuestion = await scrollTop(page);
  await wheel(page, -5000);
  const newAnswerButton = page.getByRole('button', { name: 'New answer' });
  await expect(newAnswerButton).toBeVisible();

  await expect(lastLineOfSlowAnswer(page)).toBeAttached();
  finishAnswer();
  await waitForSuggestedReplies(page);
  expect(await scrollTop(page)).toBe(0);

  await newAnswerButton.click();
  // 1 px of difference: the chat does not scroll for so little
  await expect.poll(async () => Math.abs((await scrollTop(page)) - topOfQuestion)).toBeLessThanOrEqual(1);
  await expect(chat(page).getByText(QUESTION)).toBeInViewport();
  await expect(newAnswerButton).toHaveCount(0);
});

test('calls the button "Latest answer" when the visitor has already seen the answer', async ({ api, page }) => {
  const { finishAnswer } = await askForShortAnswer(page, api);
  finishAnswer();
  await waitForSuggestedReplies(page);

  await wheel(page, -5000);

  await expect(latestAnswerButton(page)).toBeVisible();
});
