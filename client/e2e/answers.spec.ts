/** How an answer comes and is read: what a visitor sees while they wait, and what a screen reader says. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { ChatSocket, FakeApi } from './helpers/fakeApi.ts';

import { DATE, serverLlmText, serverText } from '../test/helpers/textMessages.ts';
import { ask, chat, exchangeOf, openPage, suggestedReply } from './helpers/chatPage.ts';
import { holdNextMessage, SKILLS_BUTTON, startFakeApi } from './helpers/fakeApi.ts';
import { startStream } from './helpers/streamedAnswer.ts';
import { testWith } from './helpers/test.ts';

const QUESTION = 'What did Alex draw?';
const ANSWER_ID = 'streamed';

const test = testWith(() =>
  startFakeApi({
    init: (socket) => {
      socket.sendResponses({
        buttons: [SKILLS_BUTTON],
        responses: [serverText('init', 'Hello, I am the assistant of Alex Martin.')],
      });
    },
  }),
);

/** Opens the page and asks the question. Gives the socket for the test to answer it. */
async function openAndAsk(page: Page, api: FakeApi): Promise<ChatSocket> {
  await openPage(page);
  const message = holdNextMessage(api);
  await ask(page, QUESTION);
  return message;
}

const lastExchange = (page: Page) => exchangeOf(page, QUESTION);
/** The row of five cells that shows that the server is working. */
const loadingCells = (page: Page) => lastExchange(page).locator('[aria-hidden] > i').filter({ visible: true });

test('shows the loading cells, the streamed text, the cells again, then the file and the suggested replies', async ({
  api,
  page,
}) => {
  const socket = await openAndAsk(page, api);
  const line = lastExchange(page).getByText('Alex drew');
  // one cell ends a text that streams, and takes no room in its line
  const endCellWidth = () => line.evaluate((element) => getComputedStyle(element, '::after').width);
  const lineHeight = () => line.evaluate((element) => element.clientHeight);

  await test.step('five cells before the first word', async () => {
    await expect(loadingCells(page)).toHaveCount(5);
  });

  const heightWithCell = await test.step('the text, and a cell at its end', async () => {
    startStream(socket, ANSWER_ID);
    socket.sendStream({ content: 'Alex drew', isDone: false, messageId: ANSWER_ID });

    await expect(line).toBeVisible();
    await expect(loadingCells(page)).toHaveCount(0);
    expect(await endCellWidth()).toBe('8px');
    return lineHeight();
  });

  await test.step('the whole text, and five cells while the file is on its way', async () => {
    socket.sendStream({ content: 'Alex drew the harbor.', isDone: true, messageId: ANSWER_ID });

    await expect(lastExchange(page).getByText('Alex drew the harbor.')).toBeVisible();
    expect(await endCellWidth()).toBe('auto');
    expect(await lineHeight()).toBe(heightWithCell);
    await expect(loadingCells(page)).toHaveCount(5);
    await expect(suggestedReply(page, 'Skills')).toHaveCount(0);
  });

  await test.step('the file and the suggested replies', async () => {
    socket.sendResponses({
      buttons: [SKILLS_BUTTON],
      completesResponseId: ANSWER_ID,
      responses: [
        serverLlmText(ANSWER_ID, 'Alex drew the harbor.'),
        {
          content: { fileType: 'application/pdf', name: 'harbor.pdf', url: 'http://files.test/harbor.pdf' },
          date: DATE,
          id: 'file',
          type: 'FILE',
        },
      ],
    });

    await expect(lastExchange(page).getByRole('link', { name: 'Download harbor.pdf, PDF' })).toBeVisible();
    await expect(suggestedReply(page, 'Skills')).toBeVisible();
    await expect(loadingCells(page)).toHaveCount(0);
  });
});

test('announces a streamed answer to a screen reader once, when it is complete', async ({ api, page }) => {
  const socket = await openAndAsk(page, api);
  const announcer = page.locator('[aria-live="polite"]').filter({ hasNot: page.locator('#messages-container') });
  const announced = await announcer.first().evaluateHandle((element) => {
    const texts: string[] = [];
    new MutationObserver(() => texts.push(element.textContent)).observe(element, {
      characterData: true,
      childList: true,
      subtree: true,
    });
    return texts;
  });

  startStream(socket, ANSWER_ID);
  const words = 'Alex drew the **harbor**, its boats and its lighthouse.'.split(' ');
  for (const [index] of words.entries()) {
    socket.sendStream({
      content: words.slice(0, index + 1).join(' '),
      isDone: index === words.length - 1,
      messageId: ANSWER_ID,
    });
    await page.waitForTimeout(20);
  }
  socket.sendResponses({
    buttons: [SKILLS_BUTTON],
    completesResponseId: ANSWER_ID,
    responses: [serverLlmText(ANSWER_ID, words.join(' '))],
  });
  await expect(suggestedReply(page, 'Skills')).toBeVisible();

  expect(await announced.jsonValue()).toStrictEqual(['Alex drew the harbor, its boats and its lighthouse.']);
  // the conversation itself stays silent while its text grows
  await expect(chat(page).getByRole('log')).toHaveAttribute('aria-live', 'off');
});

const questionHeading = (page: Page) => lastExchange(page).getByRole('heading', { name: QUESTION });
/** The time under the question, which a screen reader leaves out. */
const sentTime = (page: Page) => questionHeading(page).locator('[aria-hidden]');

test('shows when a question was sent while the pointer is over it', async ({ api, page }) => {
  await openAndAsk(page, api);
  await page.mouse.move(0, 0);
  await expect(sentTime(page)).toBeHidden();

  await questionHeading(page).hover();

  await expect(sentTime(page)).toBeVisible();
  await expect(sentTime(page)).toHaveText(/^\d{1,2}:\d{2}\s[AP]M$/);
});

test.describe('on a phone', () => {
  test.skip(({ browserName }) => browserName === 'firefox', 'Playwright always gives a pointer to Firefox');
  test.use({ hasTouch: true, isMobile: true, viewport: { height: 844, width: 390 } });

  test('shows when a question was sent after a tap on it, until the next tap', async ({ api, page }) => {
    await openAndAsk(page, api);
    await expect(sentTime(page)).toBeHidden();

    await questionHeading(page).tap();
    await expect(sentTime(page)).toBeVisible();

    await questionHeading(page).tap();
    await expect(sentTime(page)).toBeHidden();
  });
});

test('leaves the text meant for screen readers out of a copy', async ({ api, page }) => {
  const socket = await openAndAsk(page, api);
  socket.sendResponses({ buttons: [SKILLS_BUTTON], responses: [serverText('answer', 'Alex drew the harbor.')] });
  await expect(suggestedReply(page, 'Skills')).toBeVisible();

  const copied = await lastExchange(page).evaluate((exchange) => {
    getSelection()?.selectAllChildren(exchange);
    return getSelection()?.toString();
  });

  expect(copied?.trim().split(/\n+/)).toStrictEqual([QUESTION, 'Alex drew the harbor.']);
});
