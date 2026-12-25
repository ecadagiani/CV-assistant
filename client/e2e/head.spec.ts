/** The head: when its code loads, and what it does during a conversation. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { ChatSocket } from './helpers/fakeApi.ts';

import { serverLlmText, serverText } from '../test/helpers/textMessages.ts';
import { ask, chat, chatInput, openPageAt, ownerName, restart } from './helpers/chatPage.ts';
import { holdNextMessage } from './helpers/fakeApi.ts';
import {
  collectErrors,
  countFrames,
  expectActivity,
  head,
  HEAD_TEST_TIMEOUT,
  HEAD_WAIT,
  needWebgl2,
  NOT_FROZEN,
  setEvenFrames,
  setHidden,
  SMALL_PAGE,
} from './helpers/headPage.ts';
import { GREETING, SHORT_ANSWER_QUESTION, startRealisticApi, TIMELINE_QUESTION } from './helpers/realisticApi.ts';
import { testWith } from './helpers/test.ts';

/** The first words of the short answer. */
const ANSWER = 'Alex lives in a small harbor';

const test = testWith(startRealisticApi);
let errors: string[];

test.describe.configure(HEAD_TEST_TIMEOUT);
test.use({ hasWebgl2: true });

test.beforeEach(async ({ page }) => {
  errors = collectErrors(page);
  await setEvenFrames(page);
});

async function askAndExpectAnswer(page: Page) {
  await ask(page, SHORT_ANSWER_QUESTION);
  await expect(chat(page).getByText(ANSWER)).toBeVisible();
}

test.describe('a head that moves', () => {
  test.use({ storageState: NOT_FROZEN });

  test.beforeEach(async ({ browserName, page }) => {
    await needWebgl2(page, browserName);
  });

  test('speaks, listens, thinks and reads along with the conversation', async ({ api, page }) => {
    await test.step('the greeting', async () => {
      await openPageAt(page, ...SMALL_PAGE);
      await expectActivity(page, 'speaking');
      await expectActivity(page, 'idle');
    });

    await test.step('a question that the visitor types', async () => {
      await chatInput(page).fill('Where');
      await expectActivity(page, 'listening');
    });

    const socket = await test.step('the wait for the answer', async () => {
      const message = holdNextMessage(api);
      await ask(page, SHORT_ANSWER_QUESTION);
      const answering = await message;
      await expectActivity(page, 'thinking');

      // it says neither the line that asks to wait, nor an answer that has no word yet
      answering.sendResponses({
        buttons: [],
        keepWaiting: true,
        responses: [
          { ...serverText('wait', 'One moment, please.'), noDelay: true },
          { ...serverLlmText('streamed', ''), noDelay: true },
        ],
      });
      await api.waitForMessagesInFlight();
      await page.waitForTimeout(300);
      await expectActivity(page, 'thinking');
      return answering;
    });

    await test.step('the answer', async () => {
      socket.sendStream({ content: ANSWER, isDone: false, messageId: 'streamed' });
      await expectActivity(page, 'speaking');
      socket.sendResponses({
        completesResponseId: 'streamed',
        responses: [serverLlmText('streamed', `${ANSWER}.`)],
      });
      await expectActivity(page, 'idle');
    });

    await test.step('a timeline', async () => {
      await ask(page, TIMELINE_QUESTION);
      await expectActivity(page, 'reading');
    });

    await test.step('another conversation, on the same canvas', async () => {
      const canvas = await head(page).locator('canvas').elementHandle();
      api.handlers.init = (newSocket) => {
        newSocket.sendResponses({ responses: [serverText('second-init', GREETING)] });
      };
      await restart(page);
      await expectActivity(page, 'speaking');
      expect(await canvas.evaluate((element) => element.isConnected)).toBe(true);
    });

    expect(errors).toStrictEqual([]);
  });

  test('starts speaking once the answer is on the page, never before', async ({ page }) => {
    await openPageAt(page, ...SMALL_PAGE);
    await expectActivity(page, 'idle');
    const isAnswerThere = head(page).evaluate(
      (element: HTMLElement, answer) =>
        new Promise((resolve) => {
          new MutationObserver(() => {
            if (element.dataset['activity'] === 'speaking') resolve(document.body.textContent.includes(answer));
          }).observe(element, { attributeFilter: ['data-activity'] });
        }),
      ANSWER,
    );

    await askAndExpectAnswer(page);

    expect(await isAnswerThere).toBe(true);
  });

  test('draws nothing in a hidden tab, then says what arrived meanwhile', async ({ page }) => {
    await openPageAt(page, ...SMALL_PAGE);
    await expectActivity(page, 'idle');
    expect(await countFrames(page, 500)).toBeGreaterThan(0);

    await setHidden(page, true);
    expect(await countFrames(page, 500)).toBe(0);
    await askAndExpectAnswer(page);
    expect(await countFrames(page, 500)).toBe(0);
    await expectActivity(page, 'idle');

    await setHidden(page, false);
    await expectActivity(page, 'speaking');
  });

  test('stops drawing once it has left the page of a phone to a timeline', async ({ page }) => {
    await openPageAt(page, 375, 600);
    await expectActivity(page, 'speaking');

    await ask(page, TIMELINE_QUESTION);
    await expectActivity(page, 'reading');
    await expect.poll(() => countFrames(page, 500), { timeout: 30_000 }).toBe(0);

    await askAndExpectAnswer(page);
    await expectActivity(page, 'speaking');
  });

  test('is a flat image while the browser takes its graphics context away', async ({ page }) => {
    await openPageAt(page, ...SMALL_PAGE);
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
    await expectActivity(page, 'flat');
    await askAndExpectAnswer(page);

    await context.evaluate((extension) => {
      extension.restoreContext();
    });
    await expectActivity(page, 'idle');
    expect(errors).toStrictEqual([]);
  });
});

test('loads its code only once the greeting is on the page', async ({ api, page }) => {
  const scripts: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('HeadCanvas')) scripts.push(request.url());
  });
  const { init: greet } = api.handlers;
  const pageReady = Promise.withResolvers<ChatSocket>();
  api.handlers.init = pageReady.resolve;

  await page.goto('/');
  await expect(ownerName(page)).toBeVisible();
  const socket = await pageReady.promise;
  await page.waitForTimeout(300);
  expect(scripts).toStrictEqual([]);

  greet(socket);
  await expect(chat(page).getByText(GREETING)).toBeVisible();
  await expect(head(page)).toBeAttached(HEAD_WAIT);
  expect(scripts).toHaveLength(1);
});

test('is the only thing missing when its code cannot load', async ({ page }) => {
  await page.route('**/HeadCanvas-*.js', (route) => route.abort());
  const failure = page.waitForEvent('requestfailed', (request) => request.url().includes('HeadCanvas'));

  await openPageAt(page, ...SMALL_PAGE);
  await failure;

  await askAndExpectAnswer(page);
  await expect(head(page)).not.toBeAttached();
});
