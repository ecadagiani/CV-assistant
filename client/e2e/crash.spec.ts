/** What still works when something breaks: the storage of the browser, one message, or the whole page. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { serverLlmText, serverText } from '../test/helpers/textMessages.ts';
import { ask, chat, restart } from './helpers/chatPage.ts';
import { holdNextMessage, startFakeApi } from './helpers/fakeApi.ts';
import { streamAnswer } from './helpers/streamedAnswer.ts';
import { testWith } from './helpers/test.ts';

const GREETING = 'Hello, I am the assistant of Alex Martin.';
const QUESTION = 'What does Alex do on weekends?';
const ANSWER = 'Alex goes hiking in the Alps.';
const ANSWER_ID = 'q1_response0';
const MESSAGE_ERROR = 'This message cannot be displayed.';

const test = testWith(() =>
  startFakeApi({
    init: (socket) => {
      socket.sendResponses({ buttons: [], responses: [serverText('init', GREETING)] });
    },
    userMessage: (_message, socket) => {
      const finishAnswer = streamAnswer(socket, { responses: [serverLlmText(ANSWER_ID, ANSWER)] });
      finishAnswer();
    },
  }),
);

test('holds a conversation when the browser blocks the storage of the site', async ({ api, page }) => {
  await page.addInitScript(() => {
    for (const storage of ['localStorage', 'sessionStorage']) {
      Object.defineProperty(window, storage, {
        get: () => {
          throw new DOMException('Access is denied for this document.', 'SecurityError');
        },
      });
    }
  });
  await page.goto('/');

  await expect(chat(page).getByText(GREETING)).toBeVisible();
  await ask(page, QUESTION);
  await expect(chat(page).getByText(ANSWER)).toBeVisible();

  await restart(page);
  await expect(chat(page).getByText(ANSWER)).toHaveCount(0);
  await expect(chat(page).getByText(GREETING)).toBeVisible();
  // the page has kept the secret of the visitor in its memory
  expect(api.startRequests).toMatchObject([{ userSecret: null }, { conversationId: null, userSecret: 'secret-1' }]);
});

/** Replaces the text after the name, as a browser that translates the page does. */
async function translateAnswer(page: Page) {
  await chat(page)
    .getByText('Alex', { exact: true })
    .evaluate((name) => {
      const translated = document.createElement('span');
      translated.textContent = ' randonne';
      name.nextSibling?.replaceWith(translated);
    });
  await expect(chat(page).getByText('randonne')).toBeVisible();
}

test('keeps the chat working when React cannot update a message that the browser translated', async ({ api, page }) => {
  // the name of the error is the same in every browser, unlike its message
  const errorNames: Promise<string>[] = [];
  page.on('console', (message) => {
    const [error] = message.args();
    if (message.type() !== 'error' || !error) return;
    errorNames.push(error.evaluate((value) => (value instanceof DOMException ? value.name : 'another error')));
  });
  const message = holdNextMessage(api);
  await page.goto('/');
  await expect(chat(page).getByText(GREETING)).toBeVisible();
  await ask(page, QUESTION);
  const socket = await message;
  socket.sendResponses({ buttons: [], keepWaiting: true, responses: [serverLlmText(ANSWER_ID, '**Alex**')] });
  await expect(chat(page).getByText('Alex', { exact: true })).toBeVisible();

  // twice: the message comes back after its first failure, and only that one is reported
  for (const activity of ['climbs', 'swims']) {
    socket.sendStream({ content: `**Alex** ${activity}`, isDone: false, messageId: ANSWER_ID });
    await expect(chat(page).getByText(`Alex ${activity}`)).toBeVisible();
    await translateAnswer(page);
    // React must now remove a text that the translation has replaced
    socket.sendStream({ content: '**Alex**', isDone: false, messageId: ANSWER_ID });
    await expect(chat(page).getByText(MESSAGE_ERROR)).toBeVisible();
  }
  const domErrors = (await Promise.all(errorNames)).filter((name) => name === 'NotFoundError');
  expect(domErrors).toHaveLength(1);
  await expect(chat(page).getByText(GREETING)).toBeVisible();

  socket.sendResponses({ completesResponseId: ANSWER_ID, responses: [serverLlmText(ANSWER_ID, ANSWER)] });
  await expect(chat(page).getByText(ANSWER)).toBeVisible();
  await expect(chat(page).getByText(MESSAGE_ERROR)).toHaveCount(0);
});

test('says in both languages that the page failed, and offers to reload it', async ({ page }) => {
  await page.addInitScript(() => {
    if (sessionStorage.getItem('isRepaired')) return;
    // the page cannot start without it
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
  await expect(chat(page).getByText(GREETING)).toBeVisible();
});

test('lets the visitor scroll to the button that reloads a failed page, in a very short window', async ({ page }) => {
  await page.setViewportSize({ height: 150, width: 320 });
  // read by the page itself, not by one of its messages: the whole page fails
  await page.addInitScript(() => {
    Object.defineProperty(window, 'visualViewport', {
      get: () => {
        throw new Error('The page cannot render');
      },
    });
  });
  await page.goto('/');
  const reload = page.getByRole('button', { name: 'Reload the page' });
  await expect(reload).not.toBeInViewport();

  await page.mouse.move(160, 75);
  await page.mouse.wheel(0, 1000);

  await expect(reload).toBeInViewport({ ratio: 1 });
});
