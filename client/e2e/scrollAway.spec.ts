/** A visitor who scrolls away from an answer that still grows, played against the real client: the chat leaves them. */
import { expect } from '@playwright/test';

import { serverText } from '../test/helpers/textMessages.ts';
import { ask, chat } from './helpers/chatPage.ts';
import { holdNextMessage } from './helpers/fakeApi.ts';
import { askLongQuestion, holdAnswer, LAST_LINK, openPage, startPageApi } from './helpers/pageApi.ts';
import { expectAtTop, restingPlace, scrollTop, wheel } from './helpers/scroll.ts';
import { testWith } from './helpers/testWith.ts';

const QUESTION = 'How does Alex draw a harbor?';

const test = testWith(startPageApi);

test('leaves a visitor who goes up by a page while the answer grows', async ({ api, page }) => {
  await openPage(page, 1440, 900);
  const answer = holdAnswer(api);
  await ask(page, QUESTION);
  await answer.write(60);
  await expectAtTop(page, QUESTION);
  const top = await scrollTop(page);
  await page.getByRole('region', { name: 'Conversation' }).focus();
  await page.keyboard.press('PageUp');
  await expect.poll(() => scrollTop(page)).toBeLessThan(top);
  const place = await restingPlace(page);

  await answer.write(80);

  await expect(chat(page).getByText('Buoy 80.')).toBeAttached();
  expect(await restingPlace(page)).toBe(place);
});

test('leaves a visitor whose Tab goes from the menu to a link above the answer', async ({ api, browserName, page }) => {
  await openPage(page, 1440, 900);
  const message = holdNextMessage(api);
  await ask(page, QUESTION);
  const socket = await message;
  socket.sendResponses({ keepWaiting: true, responses: [serverText('first', 'It floats.\n\n'.repeat(60))] });
  await expectAtTop(page, QUESTION);
  const top = await scrollTop(page);
  const back = browserName === 'webkit' ? 'Alt+Shift+Tab' : 'Shift+Tab';
  await page.getByRole('button', { name: 'Menu' }).focus();
  await page.keyboard.press(back);
  await expect(chat(page).getByRole('button', { name: LAST_LINK })).toBeFocused();
  const place = await restingPlace(page);
  expect(place).toBeLessThan(top);

  socket.sendResponses({ responses: [serverText('next', 'It also shines at night.')] });

  await expect(chat(page).getByText('It also shines at night.')).toBeAttached();
  expect(await restingPlace(page)).toBe(place);
});

test('leaves a visitor who goes up one pixel at a time', async ({ api, page }) => {
  await openPage(page, 1440, 900);
  const answer = holdAnswer(api);
  await ask(page, QUESTION);
  await answer.write(60);
  await expectAtTop(page, QUESTION);
  const top = await scrollTop(page);
  for (let pixel = 1; pixel <= 5; pixel += 1) await wheel(page, -1);

  await answer.write(80);

  await expect(chat(page).getByText('Buoy 80.')).toBeAttached();
  expect(await restingPlace(page)).toBeCloseTo(top - 5);
});

test('leaves a visitor who started to drag the scrollbar before the last lines came', async ({ api, page }) => {
  await openPage(page, 1440, 900);
  await askLongQuestion(page, api, 'With which compass?');
  const answer = holdAnswer(api);
  await ask(page, QUESTION);
  await answer.write(2);
  await expect(chat(page).getByText('Buoy 2.').last()).toBeInViewport();
  await restingPlace(page);
  await page.locator('#message-list').hover();
  await page.mouse.down();
  await answer.write(4);
  await expect(chat(page).getByText('Buoy 4.').last()).toBeInViewport();
  // the browsers of the tests draw no scrollbar: this is what its drag does to the list
  await page.locator('#message-list').evaluate((list) => {
    list.scrollBy({ behavior: 'instant', top: -200 });
  });
  const place = await restingPlace(page);

  await answer.write(6);

  await expect(chat(page).getByText('Buoy 6.').last()).toBeAttached();
  expect(await restingPlace(page)).toBe(place);
});

test('leaves a visitor whose last scroll is not told yet when the next lines come', async ({ api, page }) => {
  await openPage(page, 1440, 900);
  const answer = holdAnswer(api);
  await ask(page, QUESTION);
  await answer.write(60);
  await expectAtTop(page, QUESTION);
  // WebKit can tell a scroll after the task that shows the next lines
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
  expect(await restingPlace(page)).toBe(place);
});
