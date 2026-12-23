/**
 * A picture that loads after the last message, played against the real client: the browser gives no size to
 * the captures of a company before it has them, so the conversation gets longer once the chat has scrolled.
 */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { ServerMessage } from '@cv-assistant/contract/payloads.ts';

import type { FakeApi } from './fakeApi.ts';

import { chat } from './chatPage.ts';
import { startFakeApi } from './fakeApi.ts';
import { distanceToEnd, scrollTop, wheelUp } from './scroll.ts';

const DATE = '2026-12-07T10:00:00.000Z';
const WELCOME = 'Hello again, I am the assistant of Alex Martin.';
const CAPTURES = ['capture1', 'capture2', 'capture3'].map((name) => `http://pictures.test/${name}.svg`);
const CAPTURE =
  '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500"><rect width="400" height="500"/></svg>';

const text = (id: string, content: string): ServerMessage => ({ content, date: DATE, id, type: 'TEXT_RESPONSE' });

const question = (id: string, content: string): ServerMessage => ({
  content: { content: { text: content }, type: 'DEFAULT' },
  date: DATE,
  id,
  isUser: true,
  type: 'USER_MESSAGE',
});

/** The conversation that a returning visitor finds: a long answer, the card of a company, then a short question. */
const HISTORY: ServerMessage[] = [
  question('q1', 'What did Alex build?'),
  text('q1_response0', 'Alex built fictional robots. '.repeat(300)),
  {
    content: {
      captures: CAPTURES,
      id: 'acme',
      start: '2018-09-01T00:00:00.000Z',
      text: 'Alex built fictional robots.',
      timelinePosition: 1,
      title: 'Acme Robotics',
    },
    date: DATE,
    id: 'q2_response0',
    type: 'EVENT',
  },
  question('q3', 'Can I write to Alex?'),
];

let api: FakeApi;
/** Lets the browser receive the captures. */
let sendCaptures: () => void;

test.beforeEach(async ({ page }) => {
  const isSent = new Promise<void>((resolve) => {
    sendCaptures = resolve;
  });
  await page.route('http://pictures.test/**', async (route) => {
    await isSent;
    await route.fulfill({ body: CAPTURE, contentType: 'image/svg+xml' });
  });
  api = await startFakeApi({
    init: (socket) => {
      socket.sendResponses({ buttons: [], responses: [text('init', WELCOME)] });
    },
    start: () => ({ conversationId: 'conversation-1', responses: HISTORY, userId: 'user-1' }),
    userMessage: () => undefined,
  });
  // not until the load event: Firefox holds it for the pictures that the conversation asked for before it
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(chat(page).getByText(WELCOME)).toBeVisible();
  await expect.poll(() => distanceToEnd(page)).toBeLessThanOrEqual(1);
});

test.afterEach(async () => {
  await api.close();
});

/** Waits until the captures have made the conversation longer. */
async function loadCaptures(page: Page): Promise<void> {
  sendCaptures();
  await expect
    .poll(() =>
      page
        .getByRole('img', { name: 'Acme Robotics' })
        .first()
        .evaluate((image) => image.clientHeight),
    )
    .toBeGreaterThan(300);
}

test('keeps the last message in view when the captures above it load late', async ({ page }) => {
  await loadCaptures(page);

  await expect.poll(() => distanceToEnd(page)).toBeLessThanOrEqual(1);
});

test('leaves a visitor who scrolled up in place when the captures load late', async ({ page }) => {
  const top = await wheelUp(page, 600);
  await loadCaptures(page);

  // a scroll of the chat would have moved the conversation by then
  await page.waitForTimeout(500);
  expect(await scrollTop(page)).toBe(top);
});
