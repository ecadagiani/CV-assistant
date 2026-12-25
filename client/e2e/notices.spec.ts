/** The line above the input, where the page tells the visitor about a limit, a wait or a restart. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { ask, chat, chatInput, notice, openPage, restart, sendButton, suggestedReply } from './helpers/chatPage.ts';
import { startFormApi } from './helpers/formApi.ts';
import { testWith } from './helpers/test.ts';

const QUESTION = 'What does Alex do on weekends?';

const test = testWith(startFormApi);

/** The line itself, empty when there is nothing to tell. */
const noticeLine = (page: Page) => page.getByRole('status');

test('accepts 256 characters, and counts down the last 40', async ({ page }) => {
  await openPage(page);
  await chatInput(page).fill('a'.repeat(215));
  await expect(noticeLine(page)).toBeEmpty();

  await page.keyboard.type('a');
  await expect(noticeLine(page)).toHaveText('40 characters left.');

  await page.keyboard.type('a'.repeat(45));
  await expect(noticeLine(page)).toHaveText('Limit reached: 256 characters.');
  await expect(chatInput(page)).toHaveValue('a'.repeat(256));
});

test('keeps in the input a question sent while an answer is on its way', async ({ api, page }) => {
  await openPage(page);
  api.handlers.userMessage = () => undefined;
  await ask(page, QUESTION);
  await expect(chat(page).getByText(QUESTION)).toBeVisible();

  await ask(page, 'And before?');

  await expect(notice(page, 'An answer is on its way. Your text is kept.')).toBeVisible();
  await expect(chatInput(page)).toHaveValue('And before?');
  await expect(sendButton(page)).toBeDisabled();
  await api.waitForMessagesInFlight();
  expect(api.userMessages).toHaveLength(1);
});

test('gives back the conversation cleared by a restart, and continues it', async ({ api, page }) => {
  await openPage(page);
  await ask(page, QUESTION);
  await expect(chat(page).getByText('An answer to conversation-1.')).toBeVisible();
  await expect(suggestedReply(page, 'Skills')).toBeVisible();
  await chatInput(page).fill('A draft');

  await restart(page);
  await expect(chat(page).getByText(QUESTION)).toHaveCount(0);
  await expect(chatInput(page)).toHaveValue('');
  await expect.poll(() => api.startRequests.length).toBe(2);

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(chat(page).getByText(QUESTION)).toBeVisible();
  await expect(suggestedReply(page, 'Skills')).toBeEnabled();
  await expect(chatInput(page)).toHaveValue('A draft');

  await ask(page, 'What did Alex do before?');
  await expect(chat(page).getByText('An answer to conversation-1.')).toHaveCount(2);
  expect(api.startRequests).toHaveLength(2);
});

test('offers to undo a restart for five seconds', async ({ page }) => {
  await page.clock.install();
  await openPage(page);
  await restart(page);
  await expect(notice(page, 'Conversation cleared.')).toBeVisible();

  await page.clock.runFor(5000);

  await expect(noticeLine(page)).toBeEmpty();
});

test('stops the undo countdown while the notice is hovered or focused', async ({ page }) => {
  await page.clock.install();
  await openPage(page);
  await restart(page);
  const cleared = notice(page, 'Conversation cleared.');
  const undoButton = page.getByRole('button', { name: 'Undo' });
  const countdownCell = cleared.locator('i').first();
  await expect(countdownCell).toHaveCSS('animation-play-state', 'running');

  await cleared.hover();
  await expect(countdownCell).toHaveCSS('animation-play-state', 'paused');
  await page.clock.runFor(10_000);
  await expect(cleared).toBeVisible();

  // the focus takes over from the mouse
  await undoButton.focus();
  await chat(page).hover();
  await page.clock.runFor(10_000);
  await expect(cleared).toBeVisible();

  // and the mouse from the focus
  await undoButton.hover();
  await chatInput(page).focus();
  await page.clock.runFor(10_000);
  await expect(cleared).toBeVisible();

  await chat(page).hover();
  await page.clock.runFor(5000);
  await expect(noticeLine(page)).toBeEmpty();
});
