/** An answer whose code is in a file that has not loaded: the network is down, or a deploy has replaced the file. */
import { expect } from '@playwright/test';

import type { StartResponse } from '@cv-assistant/contract/payloads.ts';

import { DATE } from '../test/helpers/textMessages.ts';
import { chat } from './helpers/chatPage.ts';
import { DESKTOP, openAnswer } from './helpers/oneAnswerApi.ts';
import { pastMessages, pastText, serveHistory } from './helpers/pastConversation.ts';
import { expectFront, SKILL_DECK, startDeckApi } from './helpers/skillDeck.ts';
import { testWith } from './helpers/test.ts';

const TALL_ANSWERS_FILE = '**/assets/tallAnswers-*.js';
const ERROR = 'This message cannot be displayed.';

const test = testWith(startDeckApi);

test('shows the skills once the network is back, without a reload', async ({ api, page }) => {
  await page.route(TALL_ANSWERS_FILE, (route) => route.abort());
  const start = Promise.withResolvers<StartResponse>();
  api.handlers.start = () => start.promise;
  const failure = page.waitForEvent('requestfailed', (request) => request.url().includes('/tallAnswers-'));
  const answer = openAnswer(page, DESKTOP);
  await failure;

  await page.unroute(TALL_ANSWERS_FILE);
  start.resolve({ conversationId: 'conversation-1', responses: [], userSecret: 'secret-1' });
  await answer;

  await expectFront(page, 'Cooking');
  expect(api.startRequests).toHaveLength(1);
});

test('offers a reload when the file is gone, and shows the skills after it', async ({ api, page }) => {
  await page.route(TALL_ANSWERS_FILE, (route) => route.fulfill({ status: 404 }));
  await openAnswer(page, DESKTOP);
  await expect(chat(page).getByText(ERROR)).toBeVisible();

  await page.unroute(TALL_ANSWERS_FILE);
  const answers = [{ content: SKILL_DECK, date: DATE, id: 'skills', type: 'SKILLS' } as const];
  serveHistory(api, pastMessages(pastText('greeting', 'Hello'), [[{ answers, question: 'Tell me more' }]]), []);
  await page.getByRole('button', { name: 'Reload the page' }).click();

  await expectFront(page, 'Cooking');
  await expect(chat(page).getByText(ERROR)).toBeHidden();
});
