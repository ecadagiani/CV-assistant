/** An answer whose layout is in a file that has not loaded: the network is down, or a deploy has replaced the file. */
import { expect } from '@playwright/test';

import type { StartResponse } from '@cv-assistant/contract/payloads.ts';

import { DATE } from '../test/helpers/textMessages.ts';
import { chat } from './helpers/chatPage.ts';
import { DESKTOP, openAnswer } from './helpers/layoutApi.ts';
import { pastMessages, pastText, serveHistory } from './helpers/pastConversation.ts';
import { expectFront, SKILL_DECK, startDeckApi } from './helpers/skillDeck.ts';
import { testWith } from './helpers/test.ts';

const LAYOUTS_FILE = '**/assets/layouts-*.js';
const ERROR = 'This message cannot be displayed.';

const test = testWith(startDeckApi);

test('shows the skills once the network is back, without a reload', async ({ api, page }) => {
  await page.route(LAYOUTS_FILE, (route) => route.abort());
  const start = Promise.withResolvers<StartResponse>();
  api.handlers.start = () => start.promise;
  const failure = page.waitForEvent('requestfailed', (request) => request.url().includes('/layouts-'));
  const answer = openAnswer(page, DESKTOP);
  await failure;

  await page.unroute(LAYOUTS_FILE);
  start.resolve({ conversationId: 'conversation-1', responses: [], userId: 'user-1' });
  await answer;

  await expectFront(page, 'Cooking');
  expect(api.startRequests).toHaveLength(1);
});

test('offers a reload when the file is gone, and shows the skills after it', async ({ api, page }) => {
  await page.route(LAYOUTS_FILE, (route) => route.fulfill({ status: 404 }));
  await openAnswer(page, DESKTOP);
  await expect(chat(page).getByText(ERROR)).toBeVisible();

  await page.unroute(LAYOUTS_FILE);
  const answers = [{ content: SKILL_DECK, date: DATE, id: 'skills', type: 'SKILLS' } as const];
  serveHistory(api, pastMessages(pastText('greeting', 'Hello'), [[{ answers, question: 'Tell me more' }]]), []);
  await page.getByRole('button', { name: 'Reload the page' }).click();

  await expectFront(page, 'Cooking');
  await expect(chat(page).getByText(ERROR)).toBeHidden();
});
