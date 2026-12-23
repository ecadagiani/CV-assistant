/** The text of an answer while the AI writes it, played against the real client: nothing that is read moves. */
import { expect, test } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

import { ask, chat, reply } from './chatPage.ts';
import { holdAnswer, openPage, startPageApi } from './pageApi.ts';

const QUESTION = 'What are the rules?';

let api: FakeApi;

test.beforeEach(async ({ page }) => {
  api = await startPageApi();
  await openPage(page, 390, 844);
});

test.afterEach(async () => {
  await api.close();
});

for (const [name, mark] of [
  ['a text', ''],
  ['a title', '### '],
] as const) {
  test(`moves no word of ${name} while the AI writes it, nor at its end`, async ({ page }) => {
    const words =
      `${'Alex draws the maps of the northern harbors, their buoys and their lights. '.repeat(3)}The end.`.split(' ');
    const textOf = (count: number) => words.slice(0, count).join(' ');
    const answer = holdAnswer(api, (count) => mark + textOf(count));
    await ask(page, QUESTION);
    const line = chat(page).getByRole('group', { name: QUESTION }).locator('p, h3').first();
    /** The place in the text of each word that has another one after it: the last one can still go to the next line. */
    const places = () =>
      line.evaluate((element) => {
        const { firstChild } = element;
        const start = element.getBoundingClientRect();
        const ends = [...(firstChild?.textContent ?? '').matchAll(/\S+(?= )/g)];
        return ends.map(({ 0: word, index }) => {
          const range = document.createRange();
          range.setStart(firstChild as Text, index);
          range.setEnd(firstChild as Text, index + word.length);
          const { left, top } = range.getBoundingClientRect();
          return `${word} ${String(Math.round(left - start.left))} ${String(Math.round(top - start.top))}`;
        });
      });

    let seen: string[] = [];
    for (let count = 1; count <= words.length; count += 1) {
      await answer.write(count);
      await expect(line).toHaveText(textOf(count));
      const shown = await places();
      expect(shown.slice(0, seen.length)).toStrictEqual(seen);
      seen = shown;
    }

    await answer.finish(words.length);
    await expect(reply(page, 'Skills')).toBeVisible();
    expect(await places()).toStrictEqual(seen);
  });
}

for (const [name, text] of [
  ['lines of code', '```\nconst boat = "red";\nsail(boat);\n```'],
  ['a rule', 'The harbor is open.\n\n---'],
] as const) {
  test(`ends ${name} with a cell that takes no room`, async ({ page }) => {
    const answer = holdAnswer(api, () => text);
    await ask(page, QUESTION);
    await answer.write(1);
    const line = chat(page).locator('[data-last-line]');
    await expect(line).toHaveCount(1);
    expect(await line.evaluate((element) => getComputedStyle(element, '::after').width)).toBe('8px');
    const block = chat(page).locator('pre, hr');
    const height = (await block.boundingBox())?.height ?? NaN;

    await answer.finish(1);
    await expect(reply(page, 'Skills')).toBeVisible();
    await expect(line).toHaveCount(0);
    expect((await block.boundingBox())?.height).toBeCloseTo(height, 1);
  });
}
