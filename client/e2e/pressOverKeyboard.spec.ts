/** The buttons that a visitor presses over the keyboard of their phone: the press takes the focus from the field. */
import { expect } from '@playwright/test';

import { boxOf, chatInput, exchangeOf, reply, sendButton } from './helpers/chatPage.ts';
import { openKeyboard, pretendTouchScreen } from './helpers/formApi.ts';
import { askLongQuestion, openPage, SHORT_QUESTION, startPageApi } from './helpers/pageApi.ts';
import { expectAtTop, wheel } from './helpers/scroll.ts';
import { testWith } from './helpers/testWith.ts';

const PHONE = { height: 844, width: 390 };
const OVER_KEYBOARD = 430;
const QUESTIONS = ['How does Alex draw a harbor?', 'With which compass?'];
const [, LAST = ''] = QUESTIONS;

const test = testWith(startPageApi);
test.use({ hasTouch: true });

test.beforeEach(async ({ page }) => {
  await pretendTouchScreen(page);
  await openPage(page, PHONE.width, PHONE.height);
});

test('the way down leads to the last answer at its first press', async ({ api, page }) => {
  for (const question of QUESTIONS) await askLongQuestion(page, api, question);
  await openKeyboard(page, chatInput(page), OVER_KEYBOARD);
  await wheel(page, -5000);

  const wayDown = page.getByRole('button', { name: 'Latest answer' });
  // under a finger that slides from its text, the page keeps its place in Safari: see still.ts
  await expect(wayDown).toHaveCSS('pointer-events', /^visiblePainted$/i);

  await wayDown.tap();

  await expect(exchangeOf(page, LAST)).toBeFocused();
  await expect(reply(page, 'Skills')).toBeVisible();
  await page.setViewportSize(PHONE); // the keyboard closes
  await expectAtTop(page, LAST);
});

test('the button that sends does it down to its last pixels', async ({ api, page }) => {
  await openKeyboard(page, chatInput(page), OVER_KEYBOARD);
  await chatInput(page).fill(SHORT_QUESTION);

  const { bottom, width, x } = await boxOf(sendButton(page));
  await page.touchscreen.tap(x + width / 2, bottom - 3);

  await expect(chatInput(page)).toHaveValue('');
  await expect.poll(() => api.userMessages.at(-1)).toMatchObject({ content: { text: SHORT_QUESTION } });
});
