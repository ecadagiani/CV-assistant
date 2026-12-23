/** The head, played against the real client: when its code comes, and what it does through a conversation. */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { ServerMessage } from '@cv-assistant/contract/payloads.ts';

import type { ChatSocket, FakeApi } from './fakeApi.ts';

import { ask, chat, chatInput, restart } from './chatPage.ts';
import {
  collectErrors,
  countFrames,
  expectActivity,
  head,
  HEAD_TEST_TIMEOUT,
  HEAD_WAIT,
  needWebgl2,
  setEvenFrames,
  setHidden,
} from './headPage.ts';
import { GREETING, LONG_QUESTION, NAME, openPage, SHORT_QUESTION, startPageApi } from './pageApi.ts';

// a small page: a computer without a graphics card draws every image with its processor
const SIZE = [620, 340] as const;
const NOT_FROZEN = { cookies: [], origins: [] };
const ANSWER = 'Alex lives in a small harbor';

const DATE = '2026-12-07T10:00:00.000Z';
const streamed = (text: string): ServerMessage => ({
  content: { isVerified: false, text },
  date: DATE,
  id: 'streamed',
  type: 'LLM_RESPONSE',
});

let api: FakeApi;
let errors: string[];

test.describe.configure(HEAD_TEST_TIMEOUT);

test.beforeEach(async ({ page }) => {
  api = await startPageApi();
  errors = collectErrors(page);
  await setEvenFrames(page);
});

test.afterEach(async () => {
  await api.close();
});

/** Holds the next answer: the test sends it on the socket that it gets. */
function holdAnswer(): Promise<ChatSocket> {
  const { userMessage } = api.handlers;
  return new Promise((resolve) => {
    api.handlers.userMessage = (_message, socket) => {
      api.handlers.userMessage = userMessage;
      resolve(socket);
    };
  });
}

/** Asks a question, and waits for the answer of the page. */
async function expectAnswer(page: Page) {
  await ask(page, SHORT_QUESTION);
  await expect(chat(page).getByText(ANSWER)).toBeVisible();
}

test.describe('a head that moves', () => {
  test.use({ storageState: NOT_FROZEN });

  test.beforeEach(async ({ browserName, page }) => {
    await needWebgl2(page, browserName);
  });

  test('goes through a conversation with the visitor', async ({ page }) => {
    await openPage(page, ...SIZE);
    await expectActivity(page, 'speaking');
    await expectActivity(page, 'idle');

    await chatInput(page).fill('Where');
    await expectActivity(page, 'listening');

    const held = holdAnswer();
    await ask(page, SHORT_QUESTION);
    const socket = await held;
    await expectActivity(page, 'thinking');

    // it does not say a message that asks to wait, and the answer takes its place in the page before its first word
    socket.sendResponses({
      buttons: [],
      keepWaiting: true,
      responses: [
        { content: 'One moment, please.', date: DATE, id: 'wait', noDelay: true, type: 'TEXT_RESPONSE' },
        { ...streamed(''), noDelay: true },
      ],
    });
    await api.roundTrip();
    await page.waitForTimeout(300);
    await expectActivity(page, 'thinking');

    socket.sendStream('streamed', ANSWER, false);
    await expectActivity(page, 'speaking');
    socket.sendResponses({ completesResponseId: 'streamed', responses: [streamed(`${ANSWER}.`)] });
    await expectActivity(page, 'idle');

    await ask(page, LONG_QUESTION);
    await expectActivity(page, 'reading');

    const canvas = await head(page).locator('canvas').elementHandle();
    api.handlers.init = (newSocket) => {
      newSocket.sendResponses({
        responses: [{ content: GREETING, date: DATE, id: 'second-init', type: 'TEXT_RESPONSE' }],
      });
    };
    await restart(page);
    await expectActivity(page, 'speaking');
    expect(await canvas.evaluate((element) => element.isConnected)).toBe(true);
    expect(errors).toStrictEqual([]);
  });

  test('starts to say an answer once its text is in the page, never before', async ({ page }) => {
    await openPage(page, ...SIZE);
    await expectActivity(page, 'idle');
    const isShownAtStart = head(page).evaluate(
      (element: HTMLElement, answer) =>
        new Promise((resolve) => {
          new MutationObserver(() => {
            if (element.dataset['activity'] === 'speaking') resolve(document.body.textContent.includes(answer));
          }).observe(element, { attributeFilter: ['data-activity'] });
        }),
      ANSWER,
    );

    await expectAnswer(page);

    expect(await isShownAtStart).toBe(true);
  });

  test('draws nothing in a tab that is hidden, and says what came meanwhile', async ({ page }) => {
    await openPage(page, ...SIZE);
    await expectActivity(page, 'idle');
    expect(await countFrames(page, 500)).toBeGreaterThan(0);

    await setHidden(page, true);
    expect(await countFrames(page, 500)).toBe(0);
    await expectAnswer(page);
    expect(await countFrames(page, 500)).toBe(0);
    await expectActivity(page, 'idle');

    await setHidden(page, false);
    await expectActivity(page, 'speaking');
  });

  test('draws nothing once it has left the page of a phone to a timeline', async ({ page }) => {
    await openPage(page, 375, 600);
    await expectActivity(page, 'speaking');

    await ask(page, LONG_QUESTION);
    await expectActivity(page, 'reading');

    await expect.poll(() => countFrames(page, 500), { timeout: 30_000 }).toBe(0);
    await expectAnswer(page);
    await expectActivity(page, 'speaking');
  });

  test('stands still while the browser takes its graphics context back', async ({ page }) => {
    await openPage(page, ...SIZE);
    await expectActivity(page, 'idle');
    const context = await page.evaluateHandle(() => {
      const element = document.querySelector<HTMLCanvasElement>('[data-activity] canvas');
      const extension = element?.getContext('webgl2')?.getExtension('WEBGL_lose_context');
      if (!extension) throw new TypeError('No graphics context to lose');
      return extension;
    });

    await context.evaluate((extension) => {
      extension.loseContext();
    });
    await expectActivity(page, 'still');
    await expectAnswer(page);

    await context.evaluate((extension) => {
      extension.restoreContext();
    });
    await expectActivity(page, 'idle');
    expect(errors).toStrictEqual([]);
  });
});

test('loads its code after the first text of the page', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('HeadCanvas')) scripts.push(request.url());
  });
  let greet: (() => void) | undefined;
  const { init } = api.handlers;
  api.handlers.init = (socket) => {
    greet = () => {
      init(socket);
    };
  };
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: NAME })).toBeVisible();
  await expect.poll(() => greet).toBeDefined();
  await page.waitForTimeout(300);
  expect(scripts).toStrictEqual([]);

  greet?.();
  await expect(chat(page).getByText(GREETING)).toBeVisible();
  await expect(head(page)).toBeAttached(HEAD_WAIT);
  expect(scripts).toHaveLength(1);
});

test('is missing from a page that cannot load its code, and nothing else is', async ({ page }) => {
  await page.route('**/HeadCanvas-*.js', (route) => route.abort());
  const failure = page.waitForEvent('requestfailed', (request) => request.url().includes('HeadCanvas'));
  await openPage(page, ...SIZE);
  await failure;
  await expectAnswer(page);

  await expect(head(page)).not.toBeAttached();
});
