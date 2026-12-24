/** Where the focus goes when the control that the visitor pressed leaves the page. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { FakeApi } from './helpers/fakeApi.ts';

import { serverText } from '../test/helpers/textMessages.ts';
import { ask, chat, chatInput, exchangeOf, reply } from './helpers/chatPage.ts';
import { pretendTouchScreen } from './helpers/formApi.ts';
import { askLongQuestion, holdAnswer, openPage, SHORT_QUESTION, startPageApi } from './helpers/pageApi.ts';
import { pastMessages, pastText, serveHistory } from './helpers/pastConversation.ts';
import { wheel } from './helpers/scroll.ts';
import { testWith } from './helpers/testWith.ts';

const QUESTIONS = ['How does Alex draw a harbor?', 'With which compass?'];
const [, QUESTION = ''] = QUESTIONS;

const test = testWith(startPageApi);

const pressReply = async (page: Page, api: FakeApi) => {
  await openPage(page, 390, 844);
  api.handlers.userMessage = () => undefined;
  await reply(page, 'Skills').click();
  return 'Skills';
};

const pressWayDown = async (page: Page, api: FakeApi) => {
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
  test(`${name} gives the focus to the input, with a mouse`, async ({ api, page }) => {
    await press(page, api);

    await expect(chatInput(page)).toBeFocused();
  });

  test(`${name} gives the focus to the question on a touch screen, and opens no keyboard`, async ({ api, page }) => {
    await pretendTouchScreen(page);

    const question = await press(page, api);

    await expect(exchangeOf(page, question)).toBeFocused();
  });
}

test('a link that fills the input gives it the focus on a touch screen, even from the contact form', async ({
  api,
  page,
}) => {
  await pretendTouchScreen(page);
  await openPage(page, 390, 844);
  api.handlers.userMessage = (_message, socket) => {
    socket.sendResponses({
      buttons: [],
      input: { data: {}, type: 'CONTACT_SIMPLE' },
      responses: [serverText('form', 'Or :intent-link[ask about the boats]{input="And the boats?" autoSend=false}.')],
    });
  };
  await reply(page, 'Skills').click();

  await page.getByRole('button', { name: 'ask about the boats' }).click();

  await expect(chatInput(page)).toHaveValue('And the boats?');
  await expect(chatInput(page)).toBeFocused();
});

test('the way down gives the focus to the last question of a conversation that is only read', async ({ api, page }) => {
  const exchanges = QUESTIONS.map((question, index) => ({
    answers: [pastText(`answer-${String(index)}`, 'The sea.\n\n'.repeat(40))],
    question,
  }));
  serveHistory(api, pastMessages(pastText('greeting', 'Hello'), [exchanges]), []);
  await page.goto('/?incognito=true');
  await expect(chat(page).getByText(QUESTION)).toBeInViewport();
  await wheel(page, -5000);

  await page.getByRole('button', { name: 'Latest answer' }).click();

  await expect(exchangeOf(page, QUESTION)).toBeFocused();
});

test('a press beside a short conversation lets the input take the focus again, once the answer comes', async ({
  api,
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
