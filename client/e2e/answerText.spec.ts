/** How the text of an answer is laid out, played against the real client: its lines, its lists, its code. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { FakeApi } from './helpers/fakeApi.ts';
import type { Color } from './helpers/pixels.ts';

import { serverText } from '../test/helpers/textMessages.ts';
import { ask, chat, reply } from './helpers/chatPage.ts';
import { openPage, startPageApi } from './helpers/pageApi.ts';
import { contrast, readPixels } from './helpers/pixels.ts';
import { restingPlace, wheel } from './helpers/scroll.ts';
import { testWith } from './helpers/testWith.ts';

const QUESTION = 'What are the rules?';
const BUTTONS = [{ text: { en: 'Skills', fr: 'Compétences' } }];

const test = testWith(startPageApi);

const lastExchange = (page: Page) =>
  chat(page)
    .getByRole('group', { name: /^You: / })
    .last();

/** Asks the question and answers it with this text, prepared by the server. */
async function askFor(page: Page, api: FakeApi, content: string, question = QUESTION) {
  api.handlers.userMessage = (_message, socket) => {
    socket.sendResponses({ buttons: BUTTONS, responses: [serverText(question, content)] });
  };
  await ask(page, question);
  await expect(lastExchange(page)).toHaveAccessibleName(`You: ${question.replace('\n', ' ')}`);
  await expect(reply(page, 'Skills')).toBeVisible();
}

const LONG_WORD = 'awordthatneverends'.repeat(12);
const CODE = `const boat = createBoat({ sails: 3, color: "red", harbor: "north", captain: "Alex", crew: ["Sam", "Lou"] });`;
const RULES = `# Rules of the harbor

Each captain writes to the harbor master before the boat leaves: ${LONG_WORD}

### Boats

1. A boat that comes back first says so: ${LONG_WORD}
   - by radio: ${LONG_WORD}
   - with a flag

##### Colors

> The red buoy is on the left: ${LONG_WORD}

\`\`\`
${CODE}
\`\`\``;

for (const width of [320, 390, 1440]) {
  test(`reads a long text at ${String(width)} px: no level of title missing, and code that scrolls alone`, async ({
    api,
    page,
  }) => {
    await openPage(page, width, 800);
    await askFor(page, api, RULES);

    const exchange = lastExchange(page);
    for (const [level, name] of [
      [2, `You: ${QUESTION}`],
      [3, 'Rules of the harbor'],
      [4, 'Boats'],
      [5, 'Colors'],
    ] as const)
      await expect(exchange.getByRole('heading', { exact: true, level, name })).toBeVisible();

    const code = exchange.getByRole('group', { name: 'Code' });
    await code.focus();
    await page.keyboard.press('ArrowRight', { delay: 300 }); // Safari scrolls while the key is down
    await expect.poll(() => code.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
    expect(await page.locator('#message-list').evaluate((list) => list.scrollWidth - list.clientWidth)).toBe(0);
  });
}

test('keeps the lines of a question', async ({ api, page }) => {
  await openPage(page, 390, 844);
  await askFor(page, api, 'Yes.', 'One boat');
  const oneLine = await lastExchange(page).getByRole('heading').boundingBox();
  await askFor(page, api, 'Yes.', 'Two\nboats');
  const twoLines = await lastExchange(page).getByRole('heading').boundingBox();
  expect(twoLines?.height).toBe(2 * (oneLine?.height ?? NaN));
});

/** Where each line of the text of an element starts, from the left of the page. */
const lineStarts = (page: Page, text: string) =>
  lastExchange(page)
    .getByText(text)
    .evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return [...range.getClientRects()].map(({ left }) => Math.round(left));
    });

test('gives the number of an item the room that it needs, and a title in an item the one of its line', async ({
  api,
  page,
}) => {
  await openPage(page, 390, 844);
  await askFor(
    page,
    api,
    `9. ${'The harbor opens. '.repeat(4)}
10. ${'The lighthouse turns. '.repeat(4)}

- ## Sails

  They are red.

Then:

2015. ${'The boats come back. '.repeat(4)}`,
  );

  const [short = 0, ...shortRest] = await lineStarts(page, 'The harbor opens.');
  expect(shortRest).toStrictEqual(shortRest.map(() => short));
  expect((await lineStarts(page, 'The lighthouse turns.'))[0]).toBe(short);
  // a year is longer than the room on its left: the first line starts after it
  const [long = 0, ...longRest] = await lineStarts(page, 'The boats come back.');
  expect(long).toBeGreaterThan(short);
  expect(longRest).toStrictEqual(longRest.map(() => short));

  const title = await lastExchange(page).getByRole('heading', { name: 'Sails' }).boundingBox();
  const line = await lastExchange(page).getByText('They are red.').boundingBox();
  expect(line?.y).toBeGreaterThanOrEqual((title?.y ?? NaN) + (title?.height ?? NaN));
});

for (const [width, height] of [
  [390, 844],
  [1440, 900],
] as const) {
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`shows code on a ground where it can be read at ${String(width)} × ${String(height)}, in ${colorScheme}`, async ({
      api,
      page,
    }) => {
      await page.emulateMedia({ colorScheme });
      await openPage(page, width, height);
      await askFor(page, api, 'Run `npm test` in the harbor.\n\n> Then `git push`.', 'How do I start?');
      await askFor(page, api, 'Run `npm start`.');
      await restingPlace(page);
      if (width === 390) await wheel(page, -200); // the exchange before it is under the head

      const { colorAt } = await readPixels(page);
      // the first two in an exchange that steps back
      for (const text of ['npm test', 'git push', 'npm start']) {
        const code = chat(page).getByText(text, { exact: true });
        const { x, y } = (await code.boundingBox()) ?? { x: NaN, y: NaN };
        const ground = colorAt(Math.round(x) + 1, Math.round(y) + 1);
        const color = await code.evaluate((element) => {
          const context = new OffscreenCanvas(1, 1).getContext('2d');
          if (!context) throw new TypeError('No canvas to read a color with');
          context.fillStyle = getComputedStyle(element).color;
          context.fillRect(0, 0, 1, 1);
          return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
        });
        expect.soft(contrast(color as Color, ground), text).toBeGreaterThanOrEqual(4.5);
        expect.soft(contrast(colorAt(Math.round(x) - 3, Math.round(y) + 1), ground), text).toBeGreaterThan(1.1);
      }
    });
  }
}
