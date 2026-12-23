/** Where the focus goes when the control that the visitor pressed leaves the page. */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

import { ask, chat, chatInput, reply } from './chatPage.ts';
import { pretendTouchScreen } from './formApi.ts';
import { askLongQuestion, holdAnswer, openPage, SHORT_QUESTION, startPageApi } from './pageApi.ts';
import { pastMessages, pastText, serveHistory } from './pastConversation.ts';
import { wheel } from './scroll.ts';

const QUESTIONS = ['How does Alex draw a harbor?', 'With which compass?'];
const [, QUESTION = ''] = QUESTIONS;

let api: FakeApi;

test.beforeEach(async () => {
  api = await startPageApi();
});

test.afterEach(async () => {
  await api.close();
});

/** The last question and its answer. */
const exchange = (page: Page, question: string) => chat(page).locator('section').filter({ hasText: question }).last();

const pressReply = async (page: Page) => {
  await openPage(page, 390, 844);
  api.handlers.userMessage = () => undefined;
  await reply(page, 'Skills').click();
  return 'Skills';
};

const pressWayDown = async (page: Page) => {
  await openPage(page, 390, 844);
  for (const question of QUESTIONS) await askLongQuestion(page, api, question);
  await wheel(page, -5000);
  await page.getByRole('button', { name: 'Latest answer' }).click();
  await expect(chat(page).getByText(QUESTION)).toBeInViewport();
  return QUESTION;
};

for (const [name, press] of [
  ['a reply', pressReply],
  ['the way down', pressWayDown],
] as const) {
  test(`${name} gives the focus to the input, with a mouse`, async ({ page }) => {
    await press(page);

    await expect(chatInput(page)).toBeFocused();
  });

  test(`${name} gives the focus to the question on a touch screen, and opens no keyboard`, async ({ page }) => {
    await pretendTouchScreen(page);

    const question = await press(page);

    await expect(exchange(page, question)).toBeFocused();
  });
}

test('the way down gives the focus to the last question of a conversation that is only read', async ({ page }) => {
  const exchanges = QUESTIONS.map((question, index) => ({
    answers: [pastText(`answer-${String(index)}`, 'The sea.\n\n'.repeat(40))],
    question,
  }));
  serveHistory(api, pastMessages(pastText('greeting', 'Hello'), [exchanges]), []);
  await page.goto('/?incognito=true');
  await expect(chat(page).getByText(QUESTION)).toBeInViewport();
  await wheel(page, -5000);

  await page.getByRole('button', { name: 'Latest answer' }).click();

  await expect(exchange(page, QUESTION)).toBeFocused();
});

test('a press beside a short conversation lets the input take the focus again, once the answer comes', async ({
  page,
}) => {
  await openPage(page, 1440, 900);
  const answer = holdAnswer(api);
  await ask(page, SHORT_QUESTION);

  await page.locator('#message-list').click({ position: { x: 10, y: 400 } });
  await expect(chatInput(page)).not.toBeFocused();
  await answer.finish(1);

  await expect(chatInput(page)).toBeFocused();
});
