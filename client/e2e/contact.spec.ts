/** The contact form, played against the real client: what it refuses, what it keeps, and what it says of its message. */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { ChatSocket, FakeApi } from './fakeApi.ts';

import { chat, chatInput, reply } from './chatPage.ts';
import { botText, confirm, openPage, SENT_ANSWER, startFormApi } from './formApi.ts';

const VALUES = { body: 'Are you available\nin January?', email: 'sam@example.test', name: 'Sam Visitor' };

const LABELS = { body: 'Message', email: 'Email address', name: 'Name' } as const;
const FIELDS = ['name', 'email', 'body'] as const;
const field = (page: Page, name: keyof typeof LABELS) => page.getByRole('textbox', { name: LABELS[name] });
const button = (page: Page, name: string) => page.getByRole('button', { exact: true, name });
const form = (page: Page) => page.getByRole('form', { name: 'Write to Eden' });

let api: FakeApi;

test.beforeEach(async () => {
  api = await startFormApi();
});

test.afterEach(async () => {
  await api.close();
});

async function openForm(page: Page) {
  await openPage(page);
  await reply(page, 'Write to Eden').click();
  await expect(form(page)).toBeVisible();
}

async function fillForm(page: Page) {
  for (const name of FIELDS) await field(page, name).fill(VALUES[name]);
}

async function expectValues(page: Page) {
  for (const name of FIELDS) await expect(field(page, name)).toHaveValue(VALUES[name]);
}

const contactMessages = () => api.userMessages.filter(({ type }) => type === 'CONTACT_SIMPLE_SEND');

/** The server gets the messages of the form, and answers none. Resolves with the socket of the first one. */
const holdConfirmation = () =>
  new Promise<ChatSocket>((resolve) => {
    api.handlers.userMessage = (_message, socket) => {
      resolve(socket);
    };
  });

test('says what each field lacks, and goes to the first one', async ({ page }) => {
  await openForm(page);
  await expect(field(page, 'name')).toBeFocused();

  // an empty field that the visitor leaves is no error
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('alert')).toHaveCount(0);

  await button(page, 'Send').click();
  await expect(page.getByRole('alert')).toHaveText([/Enter your name/, /Enter your address/, /Write your message/]);
  await expect(field(page, 'name')).toBeFocused();
  expect(contactMessages()).toStrictEqual([]);
});

test('checks the address once the visitor leaves it', async ({ page }) => {
  await openForm(page);
  await field(page, 'email').fill('sam@example');
  await expect(page.getByRole('alert')).toHaveCount(0);

  await page.keyboard.press('Tab');
  await expect(page.getByRole('alert')).toHaveText([/This address is not valid/]);

  await field(page, 'email').fill(VALUES.email);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('keeps the three fields when the server refuses the address', async ({ page }) => {
  await openForm(page);
  await fillForm(page);
  api.handlers.userMessage = (_message, socket) => {
    socket.sendResponses({
      buttons: [],
      input: { data: VALUES, refusedField: 'email', type: 'CONTACT_SIMPLE' },
      responses: [botText('This address does not work.')],
    });
  };

  await button(page, 'Send').click();

  await expect(page.getByRole('alert')).toHaveText([/This address is not accepted/]);
  await expectValues(page);
  await expect(field(page, 'email')).toBeFocused();

  // the next address leaves, with the rest as it was
  api.handlers.userMessage = (_message, socket) => {
    confirm(socket);
  };
  await field(page, 'email').fill('sam@example.org');
  await button(page, 'Send').click();
  await expect(form(page)).toBeHidden();
  expect(contactMessages().at(-1)).toMatchObject({ content: { ...VALUES, email: 'sam@example.org' } });
});

test('stays, with its three fields, when the server fails', async ({ page }) => {
  await openForm(page);
  await fillForm(page);
  api.handlers.userMessage = (_message, socket) => {
    socket.sendResponses({ buttons: [], responses: [botText('An error occurred.')] });
  };

  await button(page, 'Send').click();

  await expect(chat(page).getByText('An error occurred.')).toBeVisible();
  await expectValues(page);
  await expect(button(page, 'Send')).toBeEnabled();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('sends again after a silence, once, and a late confirmation closes the form', async ({ page }) => {
  await page.clock.install();
  await openForm(page);
  await fillForm(page);
  const firstMessage = holdConfirmation();

  await button(page, 'Send').dblclick();
  const socket = await firstMessage;
  await expect(button(page, 'Sending')).toBeDisabled();
  await expect(button(page, 'Cancel')).toBeDisabled();
  await api.roundTrip();
  expect(contactMessages()).toHaveLength(1);

  await page.clock.runFor(8000);
  await expect(page.getByRole('alert')).toHaveText([/No confirmation of sending/]);
  await expectValues(page);

  await button(page, 'Send again').dblclick();
  await expect(button(page, 'Sending')).toBeVisible();
  await api.roundTrip();
  expect(contactMessages()).toHaveLength(2);

  confirm(socket);
  await expect(form(page)).toBeHidden();
  await expect(chat(page).getByText(SENT_ANSWER)).toBeVisible();
});

test('keeps the draft of a cancelled form in the page, and nowhere else', async ({ page }) => {
  await openForm(page);
  await fillForm(page);

  await button(page, 'Cancel').click();
  await expect(form(page)).toBeHidden();
  await expect(chatInput(page)).toBeFocused();
  await button(page, 'Resume').click();
  await expectValues(page);

  const stored = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]));
  for (const value of ['Sam Visitor', VALUES.email, 'January']) expect(stored).not.toContain(value);

  await button(page, 'Send').click();
  await expect(form(page)).toBeHidden();
  // the message left: the next one starts empty
  await reply(page, 'Skills').click();
  await reply(page, 'Write to Eden').click();
  await expect(form(page)).toBeVisible();
  for (const name of FIELDS) await expect(field(page, name)).toHaveValue('');
});
