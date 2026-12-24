/** What the browser does to the scroll by itself, played against the real client: the chat puts the page back. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { serverText } from '../test/helpers/textMessages.ts';
import { ask, chat, restart } from './helpers/chatPage.ts';
import { holdNextMessage } from './helpers/fakeApi.ts';
import {
  askAndWait,
  askLongQuestion,
  LONG_QUESTION,
  openPage,
  SHORT_QUESTION,
  startPageApi,
  TIMELINE,
} from './helpers/pageApi.ts';
import { expectAtTop, restingPlace, wheel } from './helpers/scroll.ts';
import { testWith } from './helpers/testWith.ts';

const FIRST = 'How does Alex draw a harbor?';
const QUESTION = 'With which compass?';

const test = testWith(startPageApi);

/** Moves the text without any input of the visitor. */
const moveText = (page: Page) =>
  page.evaluate(() => {
    document.querySelector('#message-list')?.scrollBy({ behavior: 'instant', top: -40 });
  });

/** Notes each place where an image shows the conversation. Gives the function that reads these places. */
async function watchPlaces(page: Page): Promise<() => Promise<number[]>> {
  await page.evaluate(() => {
    const places: number[] = [];
    Object.assign(window, { places });
    const watch = () => {
      const place = document.querySelector('#message-list')?.scrollTop ?? NaN;
      if (place !== places.at(-1)) places.push(place);
      requestAnimationFrame(watch);
    };
    watch();
  });
  return () => page.evaluate(() => (window as unknown as { places: number[] }).places);
}

test('moves no line when a short answer takes the place of the waiting line', async ({ api, page }) => {
  await openPage(page, 390, 844);
  await askAndWait(page, SHORT_QUESTION);
  const message = holdNextMessage(api);
  await ask(page, QUESTION);
  await expectAtTop(page, QUESTION);
  const place = await restingPlace(page);
  const readPlaces = await watchPlaces(page);

  (await message).sendResponses({ responses: [serverText('answer', 'It floats.')] });

  await expect(chat(page).getByText('It floats.')).toBeVisible();
  await restingPlace(page);
  expect(await readPlaces()).toStrictEqual([place]);
});

test('follows the answer of a visitor who pressed the question while they waited', async ({ api, page }) => {
  await openPage(page, 390, 844);
  await askAndWait(page, SHORT_QUESTION);
  const message = holdNextMessage(api);
  await ask(page, LONG_QUESTION);
  await expectAtTop(page, LONG_QUESTION);
  await chat(page).getByText(LONG_QUESTION).click();

  (await message).sendResponses({ responses: [TIMELINE] });

  await expect(chat(page).getByRole('listitem').first()).toBeAttached();
  await restingPlace(page);
  await expectAtTop(page, LONG_QUESTION);
});

test('stops on the question even when Safari ends its smooth scroll past it', async ({ api, page }) => {
  await openPage(page, 390, 844);
  // on an iPhone, the end of a smooth scroll can come before its last move
  await page.evaluate(() => {
    const goPast = () => {
      document.querySelector('#message-list')?.scrollBy({ behavior: 'instant', top: 10 });
    };
    window.addEventListener('scrollend', goPast, { capture: true, once: true });
  });

  await askLongQuestion(page, api, QUESTION);

  await restingPlace(page);
  await expectAtTop(page, QUESTION);
});

test('puts back the text that moves by itself, even after a press during the wait for its answer', async ({
  api,
  page,
}) => {
  await openPage(page, 390, 844);
  await askAndWait(page, SHORT_QUESTION);
  const message = holdNextMessage(api);
  await ask(page, LONG_QUESTION);
  await expectAtTop(page, LONG_QUESTION);
  await chat(page).getByText(LONG_QUESTION).click();
  (await message).sendResponses({ responses: [TIMELINE] });
  await expect(chat(page).getByRole('listitem').first()).toBeAttached();
  await restingPlace(page);

  await moveText(page);

  await restingPlace(page);
  await expectAtTop(page, LONG_QUESTION);
});

test('puts back the text that moves by itself, even after an undo that follows a scroll of the welcome', async ({
  api,
  page,
}) => {
  await openPage(page, 1440, 900);
  for (const question of [FIRST, QUESTION]) await askLongQuestion(page, api, question);
  api.handlers.init = (socket) => {
    socket.sendResponses({ responses: [serverText('next-greeting', 'Hello again.\n\n'.repeat(60))] });
  };
  await restart(page);
  await expect(chat(page).getByText('Hello again.').last()).toBeAttached();
  await wheel(page, 200);
  await page.getByRole('button', { exact: true, name: 'Undo' }).click();
  await expectAtTop(page, QUESTION);

  await moveText(page);

  await restingPlace(page);
  await expectAtTop(page, QUESTION);
});

test('jumps to the question, without a smooth scroll, when the window gets another width', async ({ api, page }) => {
  await openPage(page, 1440, 900);
  for (const question of [FIRST, QUESTION]) await askLongQuestion(page, api, question);
  const start = await restingPlace(page);
  const readPlaces = await watchPlaces(page);

  await page.setViewportSize({ height: 844, width: 390 });

  await expectAtTop(page, QUESTION);
  expect(await readPlaces()).toStrictEqual([start, await restingPlace(page)]);
});
