/** What stands above the input, played against the real client: its line of notices, and the replies. */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

import { ask, chat, chatInput, notice, reply, restart, sendButton } from './chatPage.ts';
import { openPage, SKILLS_QUESTION, startFormApi } from './formApi.ts';

const QUESTION = 'What does Alex do on weekends?';

let api: FakeApi;

test.beforeEach(async () => {
  api = await startFormApi();
});

test.afterEach(async () => {
  await api.close();
});

const line = (page: Page) => page.getByRole('status');

test('takes 256 characters, and counts the last 40', async ({ page }) => {
  await openPage(page);
  await chatInput(page).fill('a'.repeat(215));
  await expect(line(page)).toBeEmpty();

  await page.keyboard.type('a');
  await expect(line(page)).toHaveText('40 characters left.');

  await page.keyboard.type('a'.repeat(45));
  await expect(line(page)).toHaveText('Limit reached: 256 characters.');
  await expect(chatInput(page)).toHaveValue('a'.repeat(256));
});

test('keeps the text that the visitor sends during an answer', async ({ page }) => {
  await openPage(page);
  api.handlers.userMessage = () => undefined;
  await ask(page, QUESTION);
  await expect(chat(page).getByText(QUESTION)).toBeVisible();

  await ask(page, 'And before?');

  await expect(notice(page, 'An answer is on its way. Your text is kept.')).toBeVisible();
  await expect(chatInput(page)).toHaveValue('And before?');
  await expect(sendButton(page)).toBeDisabled();
  await api.roundTrip();
  expect(api.userMessages).toHaveLength(1);
});

test('sends the whole text of a reply that shows a short label', async ({ page }) => {
  await openPage(page);
  await reply(page, 'Skills').click();

  await expect(chat(page).getByText(SKILLS_QUESTION)).toBeVisible();
  await api.roundTrip();
  expect(api.userMessages).toMatchObject([{ content: { payload: 'skills', text: SKILLS_QUESTION } }]);
});

test('gives back the conversation that a restart took away, and goes on in it', async ({ page }) => {
  await openPage(page);
  await ask(page, QUESTION);
  await expect(chat(page).getByText('An answer to conversation-1.')).toBeVisible();
  await expect(reply(page, 'Skills')).toBeVisible();
  await chatInput(page).fill('A draft');

  await restart(page);
  await expect(chat(page).getByText(QUESTION)).toHaveCount(0);
  await expect(chatInput(page)).toHaveValue('');
  await expect.poll(() => api.startRequests.length).toBe(2);

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(chat(page).getByText(QUESTION)).toBeVisible();
  await expect(reply(page, 'Skills')).toBeEnabled();
  await expect(chatInput(page)).toHaveValue('A draft');

  await ask(page, 'What did Alex do before?');
  await expect(chat(page).getByText('An answer to conversation-1.')).toHaveCount(2);
  expect(api.startRequests).toHaveLength(2);
});

test('forgets the last conversation after five seconds', async ({ page }) => {
  await page.clock.install();
  await openPage(page);
  await restart(page);
  await expect(notice(page, 'Conversation cleared.')).toBeVisible();

  await page.clock.runFor(5000);

  await expect(line(page)).toBeEmpty();
});

test('leaves the time to undo while the visitor points at the notice, or has the focus in it', async ({ page }) => {
  await page.clock.install();
  await openPage(page);
  await restart(page);
  const cleared = notice(page, 'Conversation cleared.');
  const undo = page.getByRole('button', { name: 'Undo' });
  const cell = cleared.locator('i').first();
  await expect(cell).toHaveCSS('animation-play-state', 'running');

  await cleared.hover();
  await expect(cell).toHaveCSS('animation-play-state', 'paused');
  await page.clock.runFor(10_000);
  await expect(cleared).toBeVisible();

  // the focus comes, the pointer leaves, then comes back before the focus leaves
  await undo.focus();
  await chat(page).hover();
  await page.clock.runFor(10_000);
  await expect(cleared).toBeVisible();
  await undo.hover();
  await chatInput(page).focus();
  await page.clock.runFor(10_000);
  await expect(cleared).toBeVisible();

  await chat(page).hover();
  await page.clock.runFor(5000);
  await expect(line(page)).toBeEmpty();
});
