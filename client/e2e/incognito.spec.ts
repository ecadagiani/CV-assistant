/** The read-only mode that `?incognito` turns on: the page sends nothing, and says so. */
import { expect } from '@playwright/test';

import { chatLink } from '@cv-assistant/contract/chatLink.ts';

import { chat, chatInput, menuButton, suggestedReply } from './helpers/chatPage.ts';
import { GREETING, startFormApi } from './helpers/formApi.ts';
import { pastMessages, pastText, serveHistory } from './helpers/pastConversation.ts';
import { testWith } from './helpers/test.ts';

const test = testWith(startFormApi);

// a value that the page does not know turns the mode on too
for (const flag of ['true', 'yes'])
  test(`offers no way to send a message, and says so, with ?incognito=${flag}`, async ({ api, page }) => {
    const skillsButton = { payload: 'skills', text: 'Skills' };
    serveHistory(api, pastMessages(pastText('greeting', GREETING), [[]]), [skillsButton]);
    await page.goto(`/?incognito=${flag}`);
    await expect(chat(page).getByText(GREETING)).toBeVisible();
    await expect(page.getByText('Read only: nothing is sent.')).toBeVisible();
    await expect(chatInput(page)).toHaveCount(0);
    await expect(suggestedReply(page, 'Skills')).toHaveCount(0);

    // the menu still shows the items that would send something, disabled, with the reason
    await menuButton(page).click();
    for (const [name, key] of [
      ['Write to Eden', 'Enter'],
      ['Start over', 'ArrowDown'], // from the last item to the first one
    ] as const) {
      const item = page.getByRole('menuitem', { name });
      await expect(item).toBeDisabled();
      await expect(item).toContainText('read only');
      await page.keyboard.press(key);
      await page.keyboard.press('Enter');
    }
    await page.getByRole('menuitemradio', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await api.waitForMessagesInFlight();
    expect(api.userMessages).toStrictEqual([]);
    expect(api.startRequests).toHaveLength(1);
  });

test('shows the conversations of a link, and keeps those of the visitor for their next visit', async ({
  api,
  page,
}) => {
  await page.goto('/');
  await expect(chat(page).getByText(GREETING)).toBeVisible();

  await page.goto(chatLink('/', 'secret-of-the-link'));
  await expect(page.getByText('Read only: nothing is sent.')).toBeVisible();
  await expect.poll(() => api.startRequests.length).toBe(2);
  await page.goto('/');
  await expect.poll(() => api.startRequests.length).toBe(3);

  expect(api.startRequests).toMatchObject([
    { userSecret: null },
    { allConversations: true, conversationId: null, userSecret: 'secret-of-the-link' },
    { conversationId: 'conversation-1', userSecret: 'secret-1' },
  ]);
});

test('shows the other chat when a second link opens in the same tab', async ({ api, page }) => {
  await page.goto(chatLink('/', 'first-secret'));
  await expect.poll(() => api.startRequests.length).toBe(1);

  await page.goto(chatLink('/', 'second-secret'));

  await expect.poll(() => api.startRequests.at(-1)).toMatchObject({ userSecret: 'second-secret' });
});

test('ignores the secret of a link that is not read-only', async ({ api, page }) => {
  await page.goto('/#userSecret=secret-of-the-link');
  await expect(chat(page).getByText(GREETING)).toBeVisible();

  expect(api.startRequests).toMatchObject([{ userSecret: null }]);
});
