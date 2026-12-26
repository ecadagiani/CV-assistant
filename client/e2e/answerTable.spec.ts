/** The tables of an answer: they fit in the page or scroll on their own, and stay still while the AI writes them. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { FakeApi } from './helpers/fakeApi.ts';

import { ask, chat, chatScroller, openPageAt, suggestedReply } from './helpers/chatPage.ts';
import { holdAnswer, startRealisticApi } from './helpers/realisticApi.ts';
import { hiddenWidth } from './helpers/scroll.ts';
import { testWith } from './helpers/test.ts';

const QUESTION = 'Which boats are in the harbor?';
const LONG_WORD = 'averylongharbor'.repeat(4);
const SMALL_TABLE = `| Boat | Sails |
|---|--:|
| The red one, which comes back first | 2 |
| The blue one | 3 |`;
/** Its link tells a screen reader that it opens a tab, with a text that stands past the visible part of the table. */
const WIDE_TABLE = `| Boat | Sails | Color | Captain | Harbor | Length |
|---|---|---|---|---|---|
| First | 2 | red | Alex | [north](https://harbor.test) | 12 m |
| Second | 3 | blue | Sam | ${LONG_WORD} | 14 m |`;

const test = testWith(startRealisticApi);

async function askFor(page: Page, api: FakeApi, content: string) {
  const answer = holdAnswer(api, () => content);
  await ask(page, QUESTION);
  await answer.finish(1);
  await expect(suggestedReply(page, 'Skills')).toBeVisible();
}

const table = (page: Page) => chat(page).getByRole('table');
/** The box around a table that is too wide: it only has this name when there is something to scroll to. */
const scrollBox = (page: Page) => chat(page).getByRole('group', { exact: true, name: 'Table' });

for (const width of [320, 390, 1440]) {
  test(`shows a small table whole at ${String(width)} px, and scrolls a wide one on its own`, async ({ api, page }) => {
    await openPageAt(page, width, 800);

    await askFor(page, api, `The boats:\n\n${SMALL_TABLE}`);
    const line = await chat(page).getByText('The boats:').boundingBox();
    const small = await table(page).boundingBox();
    expect(small?.x).toBeCloseTo(line?.x ?? NaN, 0);
    expect(small?.width).toBeCloseTo(line?.width ?? NaN, 0);
    await expect(scrollBox(page)).toHaveCount(0);

    await askFor(page, api, WIDE_TABLE);
    const box = scrollBox(page);
    await box.focus();
    await page.keyboard.press('ArrowRight', { delay: 300 }); // Safari scrolls while the key is down
    await expect.poll(() => box.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
    // every column is 14 letters of 7.5 px wide, whatever its words
    for (const header of await box.getByRole('columnheader').all())
      expect((await header.boundingBox())?.width).toBeCloseTo(105, 0);
    expect(await hiddenWidth(chatScroller(page))).toBe(0);
  });
}

for (const width of [360, 390])
  test(`fits three columns at ${String(width)} px, and shows the start of a fourth one`, async ({ api, page }) => {
    await openPageAt(page, width, 800);

    await askFor(page, api, `The boats:\n\n| Boat | Sails | Color |\n|---|---|---|\n| First | 2 | red |`);
    await expect(table(page)).toBeVisible();
    await expect(scrollBox(page)).toHaveCount(0);

    await askFor(page, api, `| Boat | Sails | Color | Captain |\n|---|---|---|---|\n| First | 2 | red | Alex |`);
    const box = await scrollBox(page).boundingBox();
    const fourth = await scrollBox(page).getByRole('columnheader', { name: 'Captain' }).boundingBox();
    // at least one letter of it
    expect((box?.x ?? NaN) + (box?.width ?? NaN) - (fourth?.x ?? NaN)).toBeGreaterThan(7.5);
  });

test('prints every column of a wide table', async ({ api, page }) => {
  await openPageAt(page, 700, 900);
  await askFor(page, api, WIDE_TABLE);
  await expect(scrollBox(page)).toBeVisible();

  await page.emulateMedia({ media: 'print' });

  await expect(scrollBox(page)).toHaveCount(0);
});

/**
 * Where the words of each finished cell stand, in px from the corner of the table. The last cell that has words is left
 * out: the AI may still write in it.
 */
const wordPlaces = (page: Page) =>
  table(page).evaluate((element: HTMLTableElement) => {
    const corner = element.getBoundingClientRect();
    const cells = [...element.rows].flatMap((row) => [...row.cells]).filter(({ textContent }) => textContent !== '');
    return cells.slice(0, -1).map((cell) => {
      const words = document.createRange();
      words.selectNodeContents(cell);
      const { left, right, top } = words.getBoundingClientRect();
      return {
        left: Math.round(left - corner.left),
        right: Math.round(right - corner.left),
        text: cell.textContent,
        top: Math.round(top - corner.top),
      };
    });
  });

test('moves no word of a row while the AI writes the next ones, nor at the end', async ({ api, page }) => {
  await openPageAt(page, 1440, 900);
  // the last row has a word longer than its column
  const words = `| Red | Alex | 2 |\n| Blue, from ${LONG_WORD} | Sam | 3 |`.split(/(?<=\s)/); // after each space
  const rowsOf = (count: number) => words.slice(0, count).join('');
  const answer = holdAnswer(api, (count) => `| Boat | Captain | Sails |\n|---|---|--:|\n${rowsOf(count)}`);
  await ask(page, QUESTION);

  let places: unknown[] = [];
  for (let count = 1; count <= words.length; count += 1) {
    await answer.write(count);
    await expect(table(page)).toHaveText(`BoatCaptainSails${rowsOf(count).replaceAll(/\s*\|\s*/g, '')}`);
    const newPlaces = await wordPlaces(page);
    expect(newPlaces.slice(0, places.length)).toStrictEqual(places);
    places = newPlaces;
  }
  expect(places).toHaveLength(8); // nine cells, without the last one
  // the square that ends a streamed text is at the right of the last column: it must not make the table scroll
  await expect(chat(page).getByRole('cell', { name: '3' })).toHaveAttribute('data-last-line');
  expect(await hiddenWidth(table(page).locator('..'))).toBe(0);

  await answer.finish(words.length);

  await expect(suggestedReply(page, 'Skills')).toBeVisible();
  expect(await wordPlaces(page)).toStrictEqual(places);
});
