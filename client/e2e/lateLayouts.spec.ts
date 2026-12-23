/** An answer that has a layout, when the code of the layouts does not come with the page. */
import { expect, test } from '@playwright/test';

import type { StartResponse } from '@cv-assistant/contract/payloads.ts';

import type { FakeApi } from './fakeApi.ts';

import { SKILL_DECK } from '../test/helpers/skillDeck.ts';
import { chat } from './chatPage.ts';
import { expectFront, startDeckApi } from './deck.ts';
import { DATE, DESKTOP, openAnswer } from './layoutApi.ts';
import { pastMessages, pastText, serveHistory } from './pastConversation.ts';

const LAYOUTS = '**/assets/layouts-*.js';
const ERROR = 'This message cannot be displayed.';

let api: FakeApi;

test.beforeEach(async () => {
  api = await startDeckApi();
});

test.afterEach(async () => {
  await api.close();
});

test('shows once the network is back, without another load of the page', async ({ page }) => {
  await page.route(LAYOUTS, (route) => route.abort());
  const start = Promise.withResolvers<StartResponse>();
  api.handlers.start = () => start.promise;
  const failure = page.waitForEvent('requestfailed', (request) => request.url().includes('/layouts-'));
  const answer = openAnswer(page, DESKTOP);
  await failure;

  await page.unroute(LAYOUTS);
  start.resolve({ conversationId: 'conversation-1', responses: [], userId: 'user-1' });

  await answer;
  await expectFront(page, 'Cooking');
  expect(api.startRequests).toHaveLength(1);
});

test('offers to load the page again when its code does not come, and is there after that', async ({ page }) => {
  // as after a deploy: the files of the page that is open are gone
  await page.route(LAYOUTS, (route) => route.fulfill({ status: 404 }));
  await openAnswer(page, DESKTOP);
  await expect(chat(page).getByText(ERROR)).toBeVisible();

  await page.unroute(LAYOUTS);
  const answers = [{ content: SKILL_DECK, date: DATE, id: 'skills', type: 'SKILLS' } as const];
  serveHistory(api, pastMessages(pastText('greeting', 'Hello'), [[{ answers, question: 'Tell me more' }]]), []);
  await page.getByRole('button', { name: 'Reload the page' }).click();

  await expectFront(page, 'Cooking');
  await expect(chat(page).getByText(ERROR)).toBeHidden();
});
