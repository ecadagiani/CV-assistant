/** The buttons that a visitor taps while the keyboard of a phone is open: the tap takes the focus from the input. */
import { expect } from '@playwright/test';

import {
  boxOf,
  chatInput,
  exchangeOf,
  latestAnswerButton,
  openPageAt,
  sendButton,
  suggestedReply,
} from './helpers/chatPage.ts';
import { askForLongAnswer, SHORT_ANSWER_QUESTION, startRealisticApi } from './helpers/realisticApi.ts';
import { expectAtTop, wheel } from './helpers/scroll.ts';
import { testWith } from './helpers/test.ts';
import { openKeyboard, pretendTouchScreen } from './helpers/touchScreen.ts';

const PHONE = { height: 844, width: 390 };
const HEIGHT_ABOVE_KEYBOARD = 430;
const LAST_QUESTION = 'With which compass?';

const test = testWith(startRealisticApi);
test.use({ hasTouch: true });

test.beforeEach(async ({ page }) => {
  await pretendTouchScreen(page);
  await openPageAt(page, PHONE.width, PHONE.height);
});

test('scrolls to the last answer at the first tap on "Latest answer"', async ({ api, page }) => {
  await askForLongAnswer(page, api, 'How does Alex draw a harbor?');
  await askForLongAnswer(page, api, LAST_QUESTION);
  await openKeyboard(page, chatInput(page), HEIGHT_ABOVE_KEYBOARD);
  await wheel(page, -5000);
  // keeps the page in place in Safari when the finger slides from the text of the button: noPageDrag.ts says how
  await expect(latestAnswerButton(page)).toHaveCSS('pointer-events', /^visiblePainted$/i);

  await latestAnswerButton(page).tap();

  await expect(exchangeOf(page, LAST_QUESTION)).toBeFocused();
  await expect(suggestedReply(page, 'Skills')).toBeVisible();
  await page.setViewportSize(PHONE); // the keyboard closes
  await expectAtTop(page, LAST_QUESTION);
});

test('sends the question at a tap on the last pixels of the send button', async ({ api, page }) => {
  await openKeyboard(page, chatInput(page), HEIGHT_ABOVE_KEYBOARD);
  await chatInput(page).fill(SHORT_ANSWER_QUESTION);

  const { bottom, width, x } = await boxOf(sendButton(page));
  await page.touchscreen.tap(x + width / 2, bottom - 3);

  await expect(chatInput(page)).toHaveValue('');
  await expect.poll(() => api.userMessages.at(-1)).toMatchObject({ content: { text: SHORT_ANSWER_QUESTION } });
});
