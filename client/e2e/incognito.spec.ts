/**
 * The incognito flag of the query string, played against the real client: incognito mode sends nothing and says so, and
 * a value of the flag it does not know turns it on.
 */
import { expect } from '@playwright/test';

import { ask, chat, chatInput, reply } from './helpers/chatPage.ts';
import { GREETING, openPage, startFormApi } from './helpers/formApi.ts';
import { testWith } from './helpers/testWith.ts';

const QUESTION = 'What does Alex do on weekends?';

const test = testWith(startFormApi);

test('receives the message sent on Enter by the time of the round trip, outside incognito mode', async ({
  api,
  page,
}) => {
  await openPage(page);
  await ask(page, QUESTION);
  // the client sent it: a failure here means it was never sent, a failure below that the barrier came too early
  await expect(chat(page).getByText(QUESTION)).toBeVisible();

  await api.roundTrip();
  expect(api.userMessages).toMatchObject([{ content: { text: QUESTION } }]);
});

for (const flag of ['true', 'yes'])
  test(`has nothing to send with, and says it, with ?incognito=${flag}`, async ({ api, page }) => {
    await page.goto(`/?incognito=${flag}`);
    await expect(chat(page).getByText(GREETING)).toBeVisible();
    await expect(page.getByText('Read only: nothing is sent.')).toBeVisible();
    await expect(chatInput(page)).toHaveCount(0);
    await expect(reply(page, 'Skills')).toHaveCount(0);

    // the rows that would send something stay in the menu, with their reason
    await page.getByRole('button', { name: 'Menu' }).click();
    for (const [name, key] of [
      ['Write to Eden', 'Enter'],
      ['Start over', 'ArrowDown'], // from the last row to the first one
    ] as const) {
      const row = page.getByRole('menuitem', { name });
      await expect(row).toBeDisabled();
      await expect(row).toContainText('read only');
      await page.keyboard.press(key);
      await page.keyboard.press('Enter');
    }
    await page.getByRole('menuitemradio', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await api.roundTrip();
    expect(api.userMessages).toStrictEqual([]);
    expect(api.startRequests).toHaveLength(1);
  });
