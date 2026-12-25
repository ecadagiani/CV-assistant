/** The scrolls that the browser makes on its own, without the visitor: the chat puts the page back. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { ChatSocket, FakeApi } from './helpers/fakeApi.ts';

import { serverText } from '../test/helpers/textMessages.ts';
import { ask, button, chat, openPageAt } from './helpers/chatPage.ts';
import { holdNextMessage } from './helpers/fakeApi.ts';
import {
  askAndWait,
  askForLongAnswer,
  restartAndScrollGreeting,
  SHORT_ANSWER_QUESTION,
  startRealisticApi,
  TIMELINE,
  TIMELINE_QUESTION,
} from './helpers/realisticApi.ts';
import { expectAtTop, readMoves, recordMoves, waitForScrollEnd } from './helpers/scroll.ts';
import { testWith } from './helpers/test.ts';

const FIRST_QUESTION = 'How does Alex draw a harbor?';
const LAST_QUESTION = 'With which compass?';

const test = testWith(startRealisticApi);

/** Moves the text by 40 px without any input from the visitor. */
const scrollAsBrowser = (page: Page) =>
  page.evaluate(() => {
    document.querySelector('#message-list')?.scrollBy({ behavior: 'instant', top: -40 });
  });

test('moves no line when a short answer replaces the loading cells', async ({ api, page }) => {
  await openPageAt(page, 390, 844);
  await askAndWait(page, SHORT_ANSWER_QUESTION);
  const message = holdNextMessage(api);
  await ask(page, LAST_QUESTION);
  await expectAtTop(page, LAST_QUESTION);
  const place = await waitForScrollEnd(page);
  await page.evaluate(recordMoves);

  (await message).sendResponses({ responses: [serverText('answer', 'It floats.')] });

  await expect(chat(page).getByText('It floats.')).toBeVisible();
  await waitForScrollEnd(page);
  expect((await readMoves(page)).scrollTops).toStrictEqual([place]);
});

/** Asks a question, and clicks it during the wait for its answer: a scroll that follows could be the visitor's own. */
async function askThenClickQuestion(page: Page, api: FakeApi): Promise<ChatSocket> {
  await openPageAt(page, 390, 844);
  await askAndWait(page, SHORT_ANSWER_QUESTION);
  const message = holdNextMessage(api);
  await ask(page, TIMELINE_QUESTION);
  await expectAtTop(page, TIMELINE_QUESTION);
  await chat(page).getByText(TIMELINE_QUESTION).click();
  return message;
}

test('stays at the question when its answer comes, even if the visitor clicked it during the wait', async ({
  api,
  page,
}) => {
  const socket = await askThenClickQuestion(page, api);

  socket.sendResponses({ responses: [TIMELINE] });

  await expect(chat(page).getByRole('listitem').first()).toBeAttached();
  await waitForScrollEnd(page);
  await expectAtTop(page, TIMELINE_QUESTION);
});

test('stops at the question even when Safari ends its smooth scroll past it', async ({ api, page }) => {
  await openPageAt(page, 390, 844);
  // on an iPhone, the event that ends a smooth scroll can come before its last move
  await page.evaluate(() => {
    const goPast = () => {
      document.querySelector('#message-list')?.scrollBy({ behavior: 'instant', top: 10 });
    };
    window.addEventListener('scrollend', goPast, { capture: true, once: true });
  });

  await askForLongAnswer(page, api, LAST_QUESTION);

  await waitForScrollEnd(page);
  await expectAtTop(page, LAST_QUESTION);
});

test('puts back a text that moves on its own, even if the visitor clicked the question during the wait', async ({
  api,
  page,
}) => {
  const socket = await askThenClickQuestion(page, api);
  socket.sendResponses({ responses: [TIMELINE] });
  await expect(chat(page).getByRole('listitem').first()).toBeAttached();
  await waitForScrollEnd(page);

  await scrollAsBrowser(page);

  await waitForScrollEnd(page);
  await expectAtTop(page, TIMELINE_QUESTION);
});

test('puts back a text that moves on its own, even after the visitor scrolled a new greeting and undid the restart', async ({
  api,
  page,
}) => {
  await openPageAt(page, 1440, 900);
  await askForLongAnswer(page, api, FIRST_QUESTION);
  await askForLongAnswer(page, api, LAST_QUESTION);
  await restartAndScrollGreeting(page, api);
  await button(page, 'Undo').click();
  await expectAtTop(page, LAST_QUESTION);

  await scrollAsBrowser(page);

  await waitForScrollEnd(page);
  await expectAtTop(page, LAST_QUESTION);
});

test('jumps to the question, without a smooth scroll, when the window changes width', async ({ api, page }) => {
  await openPageAt(page, 1440, 900);
  await askForLongAnswer(page, api, FIRST_QUESTION);
  await askForLongAnswer(page, api, LAST_QUESTION);
  const start = await waitForScrollEnd(page);
  await page.evaluate(recordMoves);

  await page.setViewportSize({ height: 844, width: 390 });

  await expectAtTop(page, LAST_QUESTION);
  expect((await readMoves(page)).scrollTops).toStrictEqual([start, await waitForScrollEnd(page)]);
});
