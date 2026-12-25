/** What takes a visitor back to their last question, besides the button of latestAnswerButton.spec.ts. */
import { expect } from '@playwright/test';

import type { ChatInput } from '@cv-assistant/contract/payloads.ts';

import { serverLlmText, serverText } from '../test/helpers/textMessages.ts';
import { ask, button, chat, contactForm, menuButton, openPageAt } from './helpers/chatPage.ts';
import { holdNextMessage } from './helpers/fakeApi.ts';
import { askForLongAnswer, restartAndScrollGreeting, SHORT_ANSWER, startRealisticApi } from './helpers/realisticApi.ts';
import { expectAtTop, scrollTop, wheel } from './helpers/scroll.ts';
import { streamAnswer } from './helpers/streamedAnswer.ts';
import { testWith } from './helpers/test.ts';

const FIRST_QUESTION = 'How does Alex draw a harbor?';
const LAST_QUESTION = 'With which compass?';
const CONTACT_FORM: ChatInput = { data: {}, type: 'CONTACT_SIMPLE' };

const test = testWith(startRealisticApi);

test('scrolls to the next question of a visitor who has read a long answer to its end', async ({ api, page }) => {
  await openPageAt(page, 1440, 900);
  await askForLongAnswer(page, api, FIRST_QUESTION);
  const top = await scrollTop(page);
  expect(await wheel(page, 5000)).toBeGreaterThan(top);

  await askForLongAnswer(page, api, LAST_QUESTION);

  await expectAtTop(page, LAST_QUESTION);
});

test('scrolls to the last answer when a visitor who reads above opens the contact form again', async ({
  api,
  page,
}) => {
  await openPageAt(page, 1440, 900);
  await askForLongAnswer(page, api, FIRST_QUESTION);
  const message = holdNextMessage(api);
  await menuButton(page).click();
  await page.getByRole('menuitem', { name: 'Write to Eden' }).click();
  (await message).sendResponses({ input: CONTACT_FORM, responses: [serverText('invitation', 'Write below.')] });
  await contactForm(page).getByRole('textbox', { name: 'Message' }).fill('Do you draw maps?');
  await button(page, 'Cancel').click();
  // what this server answers to any message, the cancellation included
  const lastAnswer = chat(page).getByText(SHORT_ANSWER);
  await expect(lastAnswer).toBeInViewport({ ratio: 1 });
  await wheel(page, -5000);
  await expect(lastAnswer).not.toBeInViewport();

  await button(page, 'Resume').click();

  await expect(contactForm(page)).toBeVisible();
  await expect(lastAnswer).toBeInViewport({ ratio: 1 });
});

test('scrolls back up to the question of a long answer when the contact form opens at its end', async ({
  api,
  page,
}) => {
  await openPageAt(page, 1440, 900);
  const message = holdNextMessage(api);
  await ask(page, LAST_QUESTION);
  const finishAnswer = streamAnswer(await message, {
    input: CONTACT_FORM,
    responses: [serverLlmText('long-answer', 'It floats.\n\n'.repeat(60))],
  });
  await expectAtTop(page, LAST_QUESTION);
  await wheel(page, 200);

  finishAnswer();

  await expect(contactForm(page)).toBeVisible();
  await expectAtTop(page, LAST_QUESTION);
});

test('scrolls to the last question when a visitor who scrolled the new greeting undoes the restart', async ({
  api,
  page,
}) => {
  await openPageAt(page, 1440, 900);
  await askForLongAnswer(page, api, FIRST_QUESTION);
  await askForLongAnswer(page, api, LAST_QUESTION);
  await restartAndScrollGreeting(page, api);

  await button(page, 'Undo').click();

  await expectAtTop(page, LAST_QUESTION);
});
