/**
 * A picture that loads after the last message, played against the real client: its message does not give its size, so
 * the conversation gets longer once the chat has scrolled.
 */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { ServerMessage } from '@cv-assistant/contract/payloads.ts';

import type { FakeApi } from './fakeApi.ts';

import { chat } from './chatPage.ts';
import { startFakeApi } from './fakeApi.ts';
import { distanceToEnd, scrollTop, wheel } from './scroll.ts';

const DATE = '2026-12-07T10:00:00.000Z';
const WELCOME = 'Hello again, I am the assistant of Alex Martin.';
const PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600"/>';

const text = (id: string, content: string): ServerMessage => ({ content, date: DATE, id, type: 'TEXT_RESPONSE' });

const question = (id: string, content: string): ServerMessage => ({
  content: { content: { text: content }, type: 'DEFAULT' },
  date: DATE,
  id,
  isUser: true,
  type: 'USER_MESSAGE',
});

/** The conversation that a returning visitor finds: a long answer, a picture, then a short question. */
const HISTORY: ServerMessage[] = [
  question('q1', 'What did Alex build?'),
  text('q1_response0', 'Alex built fictional robots. '.repeat(300)),
  {
    content: { picture: 'http://pictures.test/robot.svg', pictureAlt: 'A robot', text: 'This one counts screws.' },
    date: DATE,
    id: 'q1_response1',
    type: 'TEXT_WITH_IMAGE',
  },
  question('q3', 'Can I write to Alex?'),
];

let api: FakeApi;
/** Lets the browser receive the picture. */
let sendPicture: () => void;

test.beforeEach(async ({ page }) => {
  const isSent = new Promise<void>((resolve) => {
    sendPicture = resolve;
  });
  await page.route('http://pictures.test/**', async (route) => {
    await isSent;
    await route.fulfill({ body: PICTURE, contentType: 'image/svg+xml' });
  });
  api = await startFakeApi({
    init: (socket) => {
      socket.sendResponses({ buttons: [], responses: [text('init', WELCOME)] });
    },
    start: () => ({ conversationId: 'conversation-1', responses: HISTORY, userId: 'user-1' }),
    userMessage: () => undefined,
  });
  // not until the load event: Firefox holds it for the picture that the conversation asked for before it
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(chat(page).getByText(WELCOME)).toBeVisible();
  await expect.poll(() => distanceToEnd(page)).toBeLessThanOrEqual(1);
});

test.afterEach(async () => {
  await api.close();
});

/** Waits until the picture has made the conversation longer. */
async function loadPicture(page: Page): Promise<void> {
  sendPicture();
  await expect
    .poll(() => page.getByRole('img', { name: 'A robot' }).evaluate((image) => image.clientHeight))
    .toBeGreaterThan(200);
}

test('keeps the last message in view when the picture above it loads late', async ({ page }) => {
  await loadPicture(page);

  await expect.poll(() => distanceToEnd(page)).toBeLessThanOrEqual(1);
});

test('leaves a visitor who scrolled up in place when the picture loads late', async ({ page }) => {
  const top = await wheel(page, -600);
  await loadPicture(page);

  // a scroll of the chat would have moved the conversation by then
  await page.waitForTimeout(500);
  expect(await scrollTop(page)).toBe(top);
});
