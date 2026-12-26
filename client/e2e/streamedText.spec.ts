/** The text of an answer while the AI writes it: no word that is already there moves. */
import type { Locator } from '@playwright/test';

import { expect } from '@playwright/test';

import { ask, chat, exchangeOf, openPageAt, suggestedReply } from './helpers/chatPage.ts';
import { holdAnswer, startRealisticApi } from './helpers/realisticApi.ts';
import { testWith } from './helpers/test.ts';

const QUESTION = 'What are the rules?';
const WORDS =
  `${'Alex draws the maps of the northern harbors, their buoys and their lights. '.repeat(3)}The end.`.split(' ');

const test = testWith(startRealisticApi);

test.beforeEach(async ({ page }) => {
  await openPageAt(page, 390, 844);
});

/** The place in the text of each word but the last one, which can still go to the next line as it grows. */
const wordPlaces = (text: Locator) =>
  text.evaluate((element) => {
    const { firstChild } = element;
    const start = element.getBoundingClientRect();
    const words = [...(firstChild?.textContent ?? '').matchAll(/\S+(?= )/g)];
    return words.map(({ 0: word, index }) => {
      const range = document.createRange();
      range.setStart(firstChild as Text, index);
      range.setEnd(firstChild as Text, index + word.length);
      const { left, top } = range.getBoundingClientRect();
      return `${word} ${String(Math.round(left - start.left))} ${String(Math.round(top - start.top))}`;
    });
  });

for (const [name, mark] of [
  ['a paragraph', ''],
  ['a heading', '### '],
] as const) {
  test(`moves no word of ${name} while the AI writes it, nor once it is complete`, async ({ api, page }) => {
    const textOf = (count: number) => WORDS.slice(0, count).join(' ');
    const answer = holdAnswer(api, (count) => mark + textOf(count));
    await ask(page, QUESTION);
    const text = exchangeOf(page, QUESTION).locator('p, h3').first();

    let places: string[] = [];
    for (let count = 1; count <= WORDS.length; count += 1) {
      await answer.write(count);
      await expect(text).toHaveText(textOf(count));
      const newPlaces = await wordPlaces(text);
      expect(newPlaces.slice(0, places.length)).toStrictEqual(places);
      places = newPlaces;
    }

    await answer.finish(WORDS.length);
    await expect(suggestedReply(page, 'Skills')).toBeVisible();
    expect(await wordPlaces(text)).toStrictEqual(places);
  });
}

for (const [name, text] of [
  ['a block of code', '```\nconst boat = "red";\nsail(boat);\n```'],
  ['a horizontal rule', 'The harbor is open.\n\n---'],
] as const) {
  test(`ends ${name} with a cell that takes no room, until the answer is complete`, async ({ api, page }) => {
    const answer = holdAnswer(api, () => text);
    await ask(page, QUESTION);
    await answer.write(1);
    const lastLine = chat(page).locator('[data-last-line]');
    await expect(lastLine).toHaveCount(1);
    expect(await lastLine.evaluate((element) => getComputedStyle(element, '::after').width)).toBe('8px');
    const block = chat(page).locator('pre, hr');
    const height = (await block.boundingBox())?.height ?? NaN;

    await answer.finish(1);

    await expect(suggestedReply(page, 'Skills')).toBeVisible();
    await expect(lastLine).toHaveCount(0);
    expect((await block.boundingBox())?.height).toBeCloseTo(height, 1);
  });
}
