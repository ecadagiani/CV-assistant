/** An answer that grows after the chat has scrolled to it, played against the real client: what is read stays in place. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';
import { setTimeout as delay } from 'node:timers/promises';

import { ask, chat } from './chatPage.ts';
import { askAndWait, askLongQuestion, holdAnswer, openPage, SHORT_QUESTION, startPageApi } from './pageApi.ts';
import { distanceToEnd, expectAtTop, restingPlace, scrollTop, wheel } from './scroll.ts';
import { testWith } from './testWith.ts';

const QUESTION = 'How does Alex draw a harbor?';

const test = testWith(startPageApi);

/** Starts to note, at each frame, where the last exchange starts: the function returned gives these places. */
async function watchLastExchange(page: Page): Promise<() => Promise<number[]>> {
  await page.evaluate(() => {
    const places: number[] = [];
    Object.assign(window, { places });
    const watch = () => {
      const exchange = [...document.querySelectorAll('#messages-container section')].at(-1);
      const place = Math.round(exchange?.getBoundingClientRect().top ?? NaN);
      if (exchange && place !== places.at(-1)) places.push(place);
      requestAnimationFrame(watch);
    };
    watch();
  });
  return () => page.evaluate(() => (window as unknown as { places: number[] }).places);
}

test('moves no line of an answer when the previous exchange no longer fits above it', async ({ api, page }) => {
  await openPage(page, 390, 844);
  await askAndWait(page, SHORT_QUESTION);
  const answer = holdAnswer(api);
  await ask(page, QUESTION);
  await answer.write(1);
  await expectAtTop(page, QUESTION);
  const places = await watchLastExchange(page);

  for (let count = 2; count <= 40; count += 1) {
    await answer.write(count);
    await delay(30);
  }

  const seen = await places();
  expect(Math.max(...seen) - Math.min(...seen)).toBeLessThanOrEqual(1);
  await expectAtTop(page, QUESTION);
});

test('scrolls to a new question without a jump while its answer already streams', async ({ api, page }) => {
  await openPage(page, 390, 844);
  await askAndWait(page, SHORT_QUESTION);
  const answer = holdAnswer(api);
  const places = await watchLastExchange(page);
  await ask(page, QUESTION);
  for (let count = 1; count <= 40; count += 1) {
    await answer.write(count);
    await delay(20);
  }
  await expectAtTop(page, QUESTION);

  // the exchange before it, then the new one from the bottom of the page: it only goes up
  const seen = await places();
  const way = seen.slice(seen.indexOf(Math.max(...seen)));
  expect(way).toStrictEqual(way.toSorted((one, other) => other - one));
});

test('jumps to a new question, then follows its answer, for a visitor who asks for less motion', async ({
  api,
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openPage(page, 1440, 900);
  await askLongQuestion(page, api, SHORT_QUESTION);
  const answer = holdAnswer(api);
  const places = await watchLastExchange(page);

  await ask(page, QUESTION);
  await expect(chat(page).getByText(QUESTION)).toBeInViewport();
  await restingPlace(page);
  // the exchange before it, then the new one
  expect(await places()).toHaveLength(2);

  await answer.write(10);
  // the previous answer has the same line
  const exchange = chat(page).getByRole('group', { name: QUESTION });
  await expect(exchange.getByText('Buoy 10.', { exact: true })).toBeAttached();
  await expect.poll(() => distanceToEnd(page)).toBeLessThanOrEqual(1);
});

test('leaves a visitor who reads the rest of a long answer where they are while it grows', async ({ api, page }) => {
  await openPage(page, 390, 844);
  const answer = holdAnswer(api);
  await ask(page, QUESTION);
  await answer.write(40);
  await expectAtTop(page, QUESTION);
  const place = await wheel(page, 300);

  for (let count = 41; count <= 60; count += 1) {
    await answer.write(count);
    await delay(20);
  }

  await expect(chat(page).getByText('Buoy 60.')).toBeAttached();
  expect(await scrollTop(page)).toBe(place);
});

for (const [width, height] of [
  [390, 844],
  [1440, 900],
] as const) {
  test(`shows the end of an answer that gets higher once it is shown at ${String(width)} × ${String(height)}`, async ({
    api,
    page,
  }) => {
    await openPage(page, width, height);
    await askLongQuestion(page, api, QUESTION);
    await askAndWait(page, SHORT_QUESTION);

    // as a timeline that places its cards once it has measured them
    await chat(page)
      .getByText('Alex lives in a small harbor')
      .evaluate((answer: HTMLElement) => {
        answer.style.paddingBottom = '88px';
      });

    // on the phone, the answer takes the free room that was under it
    await expect.poll(() => distanceToEnd(page)).toBeLessThanOrEqual(1);
    if (width === 390) await expectAtTop(page, SHORT_QUESTION);
  });
}
