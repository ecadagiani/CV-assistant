/** The tables of an answer, played against the real client: they fit the page, or scroll alone, and nothing read moves. */
import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { FakeApi } from './helpers/fakeApi.ts';

import { ask, chat, reply } from './helpers/chatPage.ts';
import { holdAnswer, openPage, startPageApi } from './helpers/pageApi.ts';
import { testWith } from './helpers/testWith.ts';

const QUESTION = 'Which boats are in the harbor?';
const LONG_WORD = 'averylongharbor'.repeat(4);
const SMALL = `| Boat | Sails |
|---|--:|
| The red one, which comes back first | 2 |
| The blue one | 3 |`;
/** Its link says that it opens a tab, to a screen reader alone, out of the part of the table that shows. */
const WIDE = `| Boat | Sails | Color | Captain | Harbor | Length |
|---|---|---|---|---|---|
| First | 2 | red | Alex | [north](https://harbor.test) | 12 m |
| Second | 3 | blue | Sam | ${LONG_WORD} | 14 m |`;

const test = testWith(startPageApi);

async function askFor(page: Page, api: FakeApi, content: string) {
  const answer = holdAnswer(api, () => content);
  await ask(page, QUESTION);
  await answer.finish(1);
  await expect(reply(page, 'Skills')).toBeVisible();
}

const table = (page: Page) => chat(page).getByRole('table');
/** The box of a table, once it has something to scroll to. */
const scrollBox = (page: Page) => chat(page).getByRole('group', { exact: true, name: 'Table' });
/** How far an element can scroll sideways. */
const hiddenWidth = (element: Locator) => element.evaluate(({ clientWidth, scrollWidth }) => scrollWidth - clientWidth);

for (const width of [320, 390, 1440]) {
  test(`shows a small table whole at ${String(width)} px, and scrolls a wide one alone`, async ({ api, page }) => {
    await openPage(page, width, 800);
    await askFor(page, api, `The boats:\n\n${SMALL}`);
    const line = await chat(page).getByText('The boats:').boundingBox();
    const small = await table(page).boundingBox();
    expect(small?.x).toBeCloseTo(line?.x ?? NaN, 0);
    expect(small?.width).toBeCloseTo(line?.width ?? NaN, 0);
    await expect(scrollBox(page)).toHaveCount(0);

    await askFor(page, api, WIDE);
    const box = scrollBox(page);
    await box.focus();
    await page.keyboard.press('ArrowRight', { delay: 300 }); // Safari scrolls while the key is down
    await expect.poll(() => box.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
    // 14 letters of 7.5 px, whatever the words of the column
    for (const header of await box.getByRole('columnheader').all())
      expect((await header.boundingBox())?.width).toBeCloseTo(105, 0);
    expect(await hiddenWidth(page.locator('#message-list'))).toBe(0);
  });
}

for (const width of [360, 390])
  test(`fits three columns at ${String(width)} px, and lets the start of a fourth one show`, async ({ api, page }) => {
    await openPage(page, width, 800);
    await askFor(page, api, `The boats:\n\n| Boat | Sails | Color |\n|---|---|---|\n| First | 2 | red |`);
    await expect(table(page)).toBeVisible();
    await expect(scrollBox(page)).toHaveCount(0);

    await askFor(page, api, `| Boat | Sails | Color | Captain |\n|---|---|---|---|\n| First | 2 | red | Alex |`);
    const box = await scrollBox(page).boundingBox();
    const fourth = await scrollBox(page).getByRole('columnheader', { name: 'Captain' }).boundingBox();
    // one letter at least
    expect((box?.x ?? NaN) + (box?.width ?? NaN) - (fourth?.x ?? NaN)).toBeGreaterThan(7.5);
  });

test('prints every column of a wide table', async ({ api, page }) => {
  await openPage(page, 700, 900);
  await askFor(page, api, WIDE);
  await expect(scrollBox(page)).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(scrollBox(page)).toHaveCount(0);
});

test('moves no word of a row while the AI writes the next ones, nor at the end', async ({ api, page }) => {
  await openPage(page, 1440, 900);
  // the last row has a word longer than its column
  const words = `| Red | Alex | 2 |\n| Blue, from ${LONG_WORD} | Sam | 3 |`.split(/(?<=\s)/);
  const rowsOf = (count: number) => words.slice(0, count).join('');
  const answer = holdAnswer(api, (count) => `| Boat | Captain | Sails |\n|---|---|--:|\n${rowsOf(count)}`);
  await ask(page, QUESTION);
  /** The place in the table of each cell that has another one after it. */
  const places = () =>
    table(page).evaluate((element: HTMLTableElement) => {
      const start = element.getBoundingClientRect();
      const cells = [...element.rows].flatMap((row) => [...row.cells]);
      const last = cells.findLastIndex(({ textContent }) => textContent !== '');
      return cells.slice(0, last).map((cell) => {
        const range = document.createRange();
        range.selectNodeContents(cell);
        const { left, right, top } = range.getBoundingClientRect();
        const sides = [left - start.left, right - start.left, top - start.top].map(Math.round);
        return `${cell.textContent} ${sides.join(' ')}`;
      });
    });

  let seen: string[] = [];
  for (let count = 1; count <= words.length; count += 1) {
    await answer.write(count);
    await expect(table(page)).toHaveText(`BoatCaptainSails${rowsOf(count).replaceAll(/\s*\|\s*/g, '')}`);
    const shown = await places();
    expect(shown.slice(0, seen.length)).toStrictEqual(seen);
    seen = shown;
  }
  // the cell that ends the text, at the right of the last column, gives nothing to scroll to
  await expect(chat(page).getByRole('cell', { name: '3' })).toHaveAttribute('data-last-line');
  expect(await hiddenWidth(table(page).locator('..'))).toBe(0);

  await answer.finish(words.length);
  await expect(reply(page, 'Skills')).toBeVisible();
  expect(seen).toHaveLength(8);
  expect(await places()).toStrictEqual(seen);
});
