/**
 * What leads a visitor who reads elsewhere back to the last exchange, beside the way down (wayDown.spec.ts), played
 * against the real client.
 */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { ChatInput } from '@cv-assistant/contract/payloads.ts';

import { serverLlmText, serverText } from '../test/helpers/textMessages.ts';
import { ask, chat, restart } from './helpers/chatPage.ts';
import { holdNextMessage, streamAnswer } from './helpers/fakeApi.ts';
import { askLongQuestion, openPage, startPageApi } from './helpers/pageApi.ts';
import { expectAtTop, scrollTop, wheel } from './helpers/scroll.ts';
import { testWith } from './helpers/testWith.ts';

const FIRST = 'How does Alex draw a harbor?';
const QUESTION = 'With which compass?';
const CONTACT_FORM: ChatInput = { data: {}, type: 'CONTACT_SIMPLE' };

const test = testWith(startPageApi);

const contactForm = (page: Page) => page.getByRole('form', { name: 'Write to Eden' });
const button = (page: Page, name: string) => page.getByRole('button', { exact: true, name });

test('leads to their next question a visitor who has read a long answer to its end', async ({ api, page }) => {
  await openPage(page, 1440, 900);
  await askLongQuestion(page, api, FIRST);
  const top = await scrollTop(page);
  expect(await wheel(page, 5000)).toBeGreaterThan(top);

  await askLongQuestion(page, api, QUESTION);

  await expectAtTop(page, QUESTION);
});

test('leads to the last answer a visitor who opens the contact form again from above', async ({ api, page }) => {
  await openPage(page, 1440, 900);
  await askLongQuestion(page, api, FIRST);
  const message = holdNextMessage(api);
  await button(page, 'Menu').click();
  await page.getByRole('menuitem', { name: 'Write to Eden' }).click();
  (await message).sendResponses({ input: CONTACT_FORM, responses: [serverText('invitation', 'Write below.')] });
  await contactForm(page).getByRole('textbox', { name: 'Message' }).fill('Do you draw maps?');
  await button(page, 'Cancel').click();
  const lastAnswer = chat(page).getByText('Alex lives in a small harbor');
  await expect(lastAnswer).toBeInViewport({ ratio: 1 });
  await wheel(page, -5000);
  await expect(lastAnswer).not.toBeInViewport();

  await button(page, 'Resume').click();

  await expect(contactForm(page)).toBeVisible();
  await expect(lastAnswer).toBeInViewport({ ratio: 1 });
});

test('leads back up to the question of a long answer when the contact form comes with its end', async ({
  api,
  page,
}) => {
  await openPage(page, 1440, 900);
  const message = holdNextMessage(api);
  await ask(page, QUESTION);
  const finishAnswer = streamAnswer(await message, {
    input: CONTACT_FORM,
    responses: [serverLlmText('long-answer', 'It floats.\n\n'.repeat(60))],
  });
  await expectAtTop(page, QUESTION);
  await wheel(page, 200);

  finishAnswer();

  await expect(contactForm(page)).toBeVisible();
  await expectAtTop(page, QUESTION);
});

test('leads to the last question a visitor who scrolled the welcome, then takes their conversation back', async ({
  api,
  page,
}) => {
  await openPage(page, 1440, 900);
  for (const question of [FIRST, QUESTION]) await askLongQuestion(page, api, question);
  api.handlers.init = (socket) => {
    socket.sendResponses({ responses: [serverText('next-greeting', 'Hello again.\n\n'.repeat(60))] });
  };
  await restart(page);
  await expect(chat(page).getByText('Hello again.').last()).toBeAttached();
  await wheel(page, 200);

  await button(page, 'Undo').click();

  await expectAtTop(page, QUESTION);
});
