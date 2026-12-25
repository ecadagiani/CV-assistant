/** The read-only mode that `?incognito` turns on: the page sends nothing, and says so. */
import { expect } from '@playwright/test';

import { chat, chatInput, menuButton, suggestedReply } from './helpers/chatPage.ts';
import { GREETING, startFormApi } from './helpers/formApi.ts';
import { testWith } from './helpers/test.ts';

const test = testWith(startFormApi);

// a value that the page does not know turns the mode on too
for (const flag of ['true', 'yes'])
  test(`offers no way to send a message, and says so, with ?incognito=${flag}`, async ({ api, page }) => {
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
