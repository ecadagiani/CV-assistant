/** The conversation read with the keyboard alone. */
import { expect } from '@playwright/test';

import { openPageAt } from './helpers/chatPage.ts';
import { askForLongAnswer, startRealisticApi } from './helpers/realisticApi.ts';
import { scrollTop } from './helpers/scroll.ts';
import { testWith } from './helpers/test.ts';

const test = testWith(startRealisticApi);

test('focuses the conversation with Tab, after the language, once it can scroll, then scrolls it with Page Down', async ({
  api,
  page,
}) => {
  await openPageAt(page, 1440, 900);
  const conversation = page.getByRole('region', { name: 'Conversation' });
  await expect(conversation).toHaveCount(0);

  await askForLongAnswer(page, api, 'How does Alex draw a harbor?');
  await page.getByRole('radio', { name: 'English' }).focus();
  await page.keyboard.press('Tab');
  await expect(conversation).toBeFocused();
  // its parent draws the focus ring: its own would fade out with the text, under the veil
  await expect(conversation).toHaveCSS('outline-style', 'none');
  await expect(conversation.locator('..')).toHaveCSS('outline-style', 'solid');

  const top = await scrollTop(page);
  await page.keyboard.press('PageDown');
  await expect.poll(() => scrollTop(page)).toBeGreaterThan(top + 200);
});
