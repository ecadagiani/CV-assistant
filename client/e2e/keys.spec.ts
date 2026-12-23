/** The conversation read with the keyboard alone, played against the real client. */
import { expect, test } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

import { askLongQuestion, openPage, startPageApi } from './pageApi.ts';
import { scrollTop } from './scroll.ts';

let api: FakeApi;

test.beforeEach(async () => {
  api = await startPageApi();
});

test.afterEach(async () => {
  await api.close();
});

test('reaches the conversation after the language, once it scrolls, and scrolls it', async ({ page }) => {
  await openPage(page, 1440, 900);
  const conversation = page.getByRole('region', { name: 'Conversation' });
  await expect(conversation).toHaveCount(0);

  await askLongQuestion(page, api, 'How does Alex draw a harbor?');
  await page.getByRole('radio', { name: 'English' }).focus();
  await page.keyboard.press('Tab');

  await expect(conversation).toBeFocused();
  // the mask of the conversation would hide a ring of its own
  await expect(conversation).toHaveCSS('outline-style', 'none');
  await expect(conversation.locator('..')).toHaveCSS('outline-style', 'solid');
  const top = await scrollTop(page);
  await page.keyboard.press('PageDown');
  await expect.poll(() => scrollTop(page)).toBeGreaterThan(top + 200);
});
