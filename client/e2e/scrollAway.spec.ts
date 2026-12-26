/** A visitor who scrolls away from an answer that still grows: the chat does not take them back to it. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { FakeApi } from './helpers/fakeApi.ts';

import { serverText } from '../test/helpers/textMessages.ts';
import { ask, chat, chatScroller, menuButton, openPageAt, pressShiftTab } from './helpers/chatPage.ts';
import { holdNextMessage } from './helpers/fakeApi.ts';
import { askForLongAnswer, holdAnswer, LAST_LINK, startRealisticApi } from './helpers/realisticApi.ts';
import { expectAtTop, scrollTop, waitForScrollEnd, wheel } from './helpers/scroll.ts';
import { testWith } from './helpers/test.ts';

const QUESTION = 'How does Alex draw a harbor?';

const test = testWith(startRealisticApi);

/** Opens the page and asks a question, whose answer is already longer than the page. The test makes it grow. */
async function askForGrowingAnswer(page: Page, api: FakeApi) {
  await openPageAt(page, 1440, 900);
  const answer = holdAnswer(api);
  await ask(page, QUESTION);
  await answer.write(60);
  await expectAtTop(page, QUESTION);
  return answer;
}

test('does not move a visitor who goes up a page', async ({ api, page }) => {
  const answer = await askForGrowingAnswer(page, api);
  const top = await scrollTop(page);
  await page.getByRole('region', { name: 'Conversation' }).focus();
  await page.keyboard.press('PageUp');
  await expect.poll(() => scrollTop(page)).toBeLessThan(top);
  const place = await waitForScrollEnd(page);

  await answer.write(80);

  await expect(chat(page).getByText('Buoy 80.')).toBeAttached();
  expect(await waitForScrollEnd(page)).toBe(place);
});

test('does not move a visitor who goes back from the menu to a link above the answer with the keyboard', async ({
  api,
  page,
}) => {
  await openPageAt(page, 1440, 900);
  const message = holdNextMessage(api);
  await ask(page, QUESTION);
  const socket = await message;
  socket.sendResponses({ keepWaiting: true, responses: [serverText('first', 'It floats.\n\n'.repeat(60))] });
  await expectAtTop(page, QUESTION);
  const top = await scrollTop(page);
  await menuButton(page).focus();
  await pressShiftTab(page);
  await expect(chat(page).getByRole('button', { name: LAST_LINK })).toBeFocused();
  const place = await waitForScrollEnd(page);
  expect(place).toBeLessThan(top);

  socket.sendResponses({ responses: [serverText('next', 'It also shines at night.')] });

  await expect(chat(page).getByText('It also shines at night.')).toBeAttached();
  expect(await waitForScrollEnd(page)).toBe(place);
});

test('does not move a visitor who goes up one pixel at a time', async ({ api, page }) => {
  const answer = await askForGrowingAnswer(page, api);
  const top = await scrollTop(page);
  for (let pixel = 1; pixel <= 5; pixel += 1) await wheel(page, -1);

  await answer.write(80);

  await expect(chat(page).getByText('Buoy 80.')).toBeAttached();
  expect(await waitForScrollEnd(page)).toBeCloseTo(top - 5);
});

test('does not move a visitor who started to drag the scrollbar before the last lines came', async ({ api, page }) => {
  await openPageAt(page, 1440, 900);
  await askForLongAnswer(page, api, 'With which compass?');
  const answer = holdAnswer(api);
  await ask(page, QUESTION);
  await answer.write(2);
  await expect(chat(page).getByText('Buoy 2.').last()).toBeInViewport();
  await waitForScrollEnd(page);
  await chatScroller(page).hover();
  await page.mouse.down();
  await answer.write(4);
  await expect(chat(page).getByText('Buoy 4.').last()).toBeInViewport();
  // the browsers of the tests show no scrollbar: this is what dragging it does
  await chatScroller(page).evaluate((list) => {
    list.scrollBy({ behavior: 'instant', top: -200 });
  });
  const place = await waitForScrollEnd(page);

  await answer.write(6);

  await expect(chat(page).getByText('Buoy 6.').last()).toBeAttached();
  expect(await waitForScrollEnd(page)).toBe(place);
});

test('does not move a visitor whose last scroll is still unknown to the page when the next lines come', async ({
  api,
  page,
}) => {
  const answer = await askForGrowingAnswer(page, api);
  // WebKit can fire the scroll event after the task that shows the next lines
  await page.evaluate(() => {
    for (const type of ['scroll', 'scrollend'])
      window.addEventListener(
        type,
        (event) => {
          event.stopImmediatePropagation();
        },
        { capture: true },
      );
  });
  const place = await wheel(page, -200);

  await answer.write(80);

  await expect(chat(page).getByText('Buoy 80.')).toBeAttached();
  expect(await waitForScrollEnd(page)).toBe(place);
});
