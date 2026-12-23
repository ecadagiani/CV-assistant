/** How the answers come and read, played against the real client: what a visitor sees, and what a screen reader says. */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { ServerMessage } from '@cv-assistant/contract/payloads.ts';

import type { ChatSocket, FakeApi } from './fakeApi.ts';

import { ask, chat, reply } from './chatPage.ts';
import { startFakeApi } from './fakeApi.ts';

const DATE = '2026-12-07T10:00:00.000Z';
const WELCOME = 'Hello, I am the assistant of Alex Martin.';
const QUESTION = 'What did Alex draw?';
const BUTTONS = [{ text: { en: 'Skills', fr: 'Compétences' } }];

const text = (id: string, content: string): ServerMessage => ({ content, date: DATE, id, type: 'TEXT_RESPONSE' });
const llmText = (content: string): ServerMessage => ({
  content: { isVerified: false, text: content },
  date: DATE,
  id: 'streamed',
  type: 'LLM_RESPONSE',
});

let api: FakeApi;
let asked: Promise<ChatSocket>;

test.beforeEach(async () => {
  const { promise, resolve } = Promise.withResolvers<ChatSocket>();
  asked = promise;
  api = await startFakeApi({
    init: (socket) => {
      socket.sendResponses({ buttons: BUTTONS, responses: [text('init', WELCOME)] });
    },
    start: () => ({ conversationId: 'conversation-1', responses: [], userId: 'user-1' }),
    userMessage: (_message, socket) => {
      resolve(socket);
    },
  });
});

test.afterEach(async () => {
  await api.close();
});

/** Opens the page, asks the question, and gives the server that answers it. */
async function openAndAsk(page: Page): Promise<ChatSocket> {
  await page.goto('/');
  await expect(reply(page, 'Skills')).toBeVisible();
  await ask(page, QUESTION);
  return asked;
}

const lastExchange = (page: Page) => chat(page).getByRole('group', { name: QUESTION });
/** The five cells of a wait. */
const waitingCells = (page: Page) => lastExchange(page).locator('[aria-hidden] > i').filter({ visible: true });

test('waits with five cells, writes the text, waits again, then shows the layouts and the replies', async ({
  page,
}) => {
  const server = await openAndAsk(page);
  await expect(waitingCells(page)).toHaveCount(5);

  server.sendResponses({ buttons: [], keepWaiting: true, responses: [{ ...llmText(''), noDelay: true }] });
  server.sendStream('streamed', 'Alex drew', false);
  const line = lastExchange(page).getByText('Alex drew');
  await expect(line).toBeVisible();
  await expect(waitingCells(page)).toHaveCount(0);
  // one cell ends the text, and takes no room
  const endCell = () => line.evaluate((element) => getComputedStyle(element, '::after').width);
  expect(await endCell()).toBe('8px');
  const height = await line.evaluate((element) => element.clientHeight);

  server.sendStream('streamed', 'Alex drew the harbor.', true);
  await expect(lastExchange(page).getByText('Alex drew the harbor.')).toBeVisible();
  expect(await endCell()).toBe('auto');
  expect(await line.evaluate((element) => element.clientHeight)).toBe(height);
  await expect(waitingCells(page)).toHaveCount(5);
  await expect(reply(page, 'Skills')).toHaveCount(0);

  server.sendResponses({
    buttons: BUTTONS,
    completesResponseId: 'streamed',
    responses: [
      llmText('Alex drew the harbor.'),
      {
        content: { fileType: 'application/pdf', name: 'harbor.pdf', url: 'http://files.test/harbor.pdf' },
        date: DATE,
        id: 'file',
        type: 'FILE',
      },
    ],
  });
  await expect(lastExchange(page).getByRole('link', { name: 'Download harbor.pdf, PDF' })).toBeVisible();
  await expect(reply(page, 'Skills')).toBeVisible();
  await expect(waitingCells(page)).toHaveCount(0);
});

test('says a streamed answer once to a screen reader', async ({ page }) => {
  const server = await openAndAsk(page);
  const region = page.locator('[aria-live="polite"]').filter({ hasNot: page.locator('#messages-container') });
  await region.first().evaluate((element) => {
    const said: string[] = [];
    Object.assign(window, { said });
    new MutationObserver(() => said.push(element.textContent)).observe(element, {
      characterData: true,
      childList: true,
      subtree: true,
    });
  });

  server.sendResponses({ buttons: [], keepWaiting: true, responses: [{ ...llmText(''), noDelay: true }] });
  const words = 'Alex drew the **harbor**, its boats and its lighthouse.'.split(' ');
  for (const [index] of words.entries()) {
    server.sendStream('streamed', words.slice(0, index + 1).join(' '), index === words.length - 1);
    await page.waitForTimeout(20);
  }
  server.sendResponses({ buttons: BUTTONS, completesResponseId: 'streamed', responses: [llmText(words.join(' '))] });
  await expect(reply(page, 'Skills')).toBeVisible();

  expect(await page.evaluate(() => (window as unknown as { said: string[] }).said)).toStrictEqual([
    'Alex drew the harbor, its boats and its lighthouse.',
  ]);
  // the conversation, where the text grows, says nothing by itself
  await expect(chat(page).getByRole('log')).toHaveAttribute('aria-live', 'off');
});

/** The time under a question, which has no name: a screen reader leaves it out. */
const sentTime = (page: Page) => lastExchange(page).getByRole('heading', { name: QUESTION }).locator('[aria-hidden]');

test('shows when a question was sent under the pointer', async ({ page }) => {
  await openAndAsk(page);
  await page.mouse.move(0, 0);
  await expect(sentTime(page)).toBeHidden();
  await lastExchange(page).getByRole('heading', { name: QUESTION }).hover();
  await expect(sentTime(page)).toBeVisible();
  await expect(sentTime(page)).toHaveText(/^\d{1,2}:\d{2}\s[AP]M$/);
});

test('shows when a question was sent after a tap, until the next one', async ({ browser, browserName }) => {
  test.skip(browserName === 'firefox', 'Playwright gives Firefox no screen without a pointer');
  const page = await browser.newPage({ hasTouch: true, isMobile: true, viewport: { height: 844, width: 390 } });
  await openAndAsk(page);
  await expect(sentTime(page)).toBeHidden();
  await lastExchange(page).getByRole('heading', { name: QUESTION }).tap();
  await expect(sentTime(page)).toBeVisible();
  await lastExchange(page).getByRole('heading', { name: QUESTION }).tap();
  await expect(sentTime(page)).toBeHidden();
  await page.close();
});

test('leaves out of a copy what only a screen reader says', async ({ page }) => {
  const server = await openAndAsk(page);
  server.sendResponses({ buttons: BUTTONS, responses: [text('answer', 'Alex drew the harbor.')] });
  await expect(reply(page, 'Skills')).toBeVisible();
  const copied = await lastExchange(page).evaluate((exchange) => {
    getSelection()?.selectAllChildren(exchange);
    return getSelection()?.toString();
  });
  expect(copied?.trim().split(/\n+/)).toStrictEqual([QUESTION, 'Alex drew the harbor.']);
});

test('says in both languages that the page failed, and offers to load it again', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('isRepaired')) return;
    // what the page reads first, and that no part of it can do without
    window.matchMedia = () => {
      throw new Error('The page cannot render');
    };
  });
  await page.goto('/');

  await expect(page.getByRole('alert')).toContainText('La page a rencontré une erreur.');
  await expect(page.getByRole('alert')).toContainText('The page encountered an error.');

  await page.evaluate(() => {
    sessionStorage.setItem('isRepaired', 'true');
  });
  await page.getByRole('button', { name: 'Recharger la page · Reload the page' }).click();
  await expect(chat(page).getByText(WELCOME)).toBeVisible();
});
