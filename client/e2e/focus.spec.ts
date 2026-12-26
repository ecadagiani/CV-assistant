/** Where the focus goes when the visitor presses a control that then leaves the page. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { FakeApi } from './helpers/fakeApi.ts';

import { serverText } from '../test/helpers/textMessages.ts';
import {
  ask,
  chat,
  chatInput,
  chatScroller,
  exchangeOf,
  latestAnswerButton,
  openPageAt,
  suggestedReply,
} from './helpers/chatPage.ts';
import { pastMessages, pastText, serveHistory } from './helpers/pastConversation.ts';
import { askForLongAnswer, holdAnswer, SHORT_ANSWER_QUESTION, startRealisticApi } from './helpers/realisticApi.ts';
import { wheel } from './helpers/scroll.ts';
import { testWith } from './helpers/test.ts';
import { pretendTouchScreen } from './helpers/touchScreen.ts';

const FIRST_QUESTION = 'How does Alex draw a harbor?';
const LAST_QUESTION = 'With which compass?';

const test = testWith(startRealisticApi);

async function clickSuggestedReply(page: Page, api: FakeApi) {
  await openPageAt(page, 390, 844);
  api.handlers.userMessage = () => undefined;
  await suggestedReply(page, 'Skills').click();
}

async function clickLatestAnswer(page: Page, api: FakeApi) {
  await openPageAt(page, 390, 844);
  await askForLongAnswer(page, api, FIRST_QUESTION);
  await askForLongAnswer(page, api, LAST_QUESTION);
  await wheel(page, -5000);
  await latestAnswerButton(page).click();
  await expect(chat(page).getByText(LAST_QUESTION)).toBeInViewport();
}

for (const { click, control, question } of [
  { click: clickSuggestedReply, control: 'a suggested reply', question: 'Skills' },
  { click: clickLatestAnswer, control: 'the button "Latest answer"', question: LAST_QUESTION },
]) {
  test(`moves the focus from ${control} to the input, with a mouse`, async ({ api, page }) => {
    await click(page, api);

    await expect(chatInput(page)).toBeFocused();
  });

  test(`moves the focus from ${control} to the question on a touch screen, and opens no keyboard`, async ({
    api,
    page,
  }) => {
    await pretendTouchScreen(page);

    await click(page, api);

    await expect(exchangeOf(page, question)).toBeFocused();
  });
}

test('focuses the input when a link fills it, also on a touch screen and from the contact form', async ({
  api,
  page,
}) => {
  await pretendTouchScreen(page);
  await openPageAt(page, 390, 844);
  api.handlers.userMessage = (_message, socket) => {
    socket.sendResponses({
      buttons: [],
      input: { data: {}, type: 'CONTACT_SIMPLE' },
      responses: [serverText('form', 'Or :intent-link[ask about the boats]{input="And the boats?" autoSend=false}.')],
    });
  };
  await suggestedReply(page, 'Skills').click();

  await page.getByRole('button', { name: 'ask about the boats' }).click();

  await expect(chatInput(page)).toHaveValue('And the boats?');
  await expect(chatInput(page)).toBeFocused();
});

test('moves the focus from "Latest answer" to the last question of a read-only conversation', async ({ api, page }) => {
  const exchanges = [FIRST_QUESTION, LAST_QUESTION].map((question, index) => ({
    answers: [pastText(`answer-${String(index)}`, 'The sea.\n\n'.repeat(40))],
    question,
  }));
  serveHistory(api, pastMessages(pastText('greeting', 'Hello'), [exchanges]), []);
  await page.goto('/?incognito=true');
  await expect(chat(page).getByText(LAST_QUESTION)).toBeInViewport();
  await wheel(page, -5000);

  await latestAnswerButton(page).click();

  await expect(exchangeOf(page, LAST_QUESTION)).toBeFocused();
});

test('gives the focus back to the input when the answer comes, after a click beside a short conversation', async ({
  api,
  page,
}) => {
  await openPageAt(page, 1440, 900);
  const answer = holdAnswer(api);
  await ask(page, SHORT_ANSWER_QUESTION);

  await chatScroller(page).click({ position: { x: 10, y: 400 } });
  await expect(chatInput(page)).not.toBeFocused();
  await answer.finish(1);

  await expect(chatInput(page)).toBeFocused();
});
