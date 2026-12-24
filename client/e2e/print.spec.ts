/** The page on paper: the conversation alone, whole, and nothing that only a screen can use. */
import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import type { FakeApi } from './helpers/fakeApi.ts';

import { DENSE_TIMELINE, DENSE_TIMELINE_NOW } from '../test/helpers/denseTimeline.ts';
import { DATE, serverText } from '../test/helpers/textMessages.ts';
import { chat, chatInput, reply } from './helpers/chatPage.ts';
import { deck, startDeckApi } from './helpers/deck.ts';
import { head, HEAD_WAIT } from './helpers/headPage.ts';
import { openAnswer, startLayoutApi } from './helpers/layoutApi.ts';
import {
  askAndWait,
  askLongQuestion,
  GREETING,
  NAME,
  openPage,
  SHORT_QUESTION,
  startPageApi,
} from './helpers/pageApi.ts';
import { test } from './helpers/test.ts';

/** A sheet of A4 between its margins. */
const PAPER = { height: 1000, width: 718 };
const BLACK = 'rgb(0, 0, 0)';
const WHITE = 'rgb(255, 255, 255)';

let api: FakeApi | undefined;

test.use({ colorScheme: 'dark' });

test.afterEach(async () => {
  await api?.close(); // a test that is skipped has none
});

/** The media before the size: the page is never as narrow as a sheet on the screen. */
const print = async (page: Page) => {
  await page.emulateMedia({ media: 'print' });
  await page.setViewportSize(PAPER);
};

/** From the first to the last, each under the one before it, and all of them on the sheet. */
async function expectOneUnderTheOther(parts: Locator) {
  const boxes = await parts.evaluateAll((all) =>
    all.map((part) => {
      const { bottom, right, top } = part.getBoundingClientRect();
      return { bottom, right, top };
    }),
  );
  for (const [index, { right, top }] of boxes.entries()) {
    expect(top).toBeGreaterThan(boxes[index - 1]?.bottom ?? 0);
    expect(right).toBeLessThanOrEqual(PAPER.width);
  }
}

test('prints the conversation alone, in black on white, under the name and the address of the site', async ({
  page,
}) => {
  api = await startPageApi();
  await openPage(page, 1440, 900);
  await askAndWait(page, SHORT_QUESTION);
  await askAndWait(page, 'And in winter?');
  await expect(head(page)).toBeVisible(HEAD_WAIT);
  await print(page);

  const name = page.getByRole('heading', { level: 1, name: NAME });
  const address = page.getByText(new URL(page.url()).host, { exact: true });
  await expect(address).toBeVisible();
  await expectOneUnderTheOther(name.or(chat(page).getByText(GREETING)));

  await expect(chatInput(page)).toBeHidden();
  await expect(reply(page, 'Skills')).toBeHidden();
  await expect(page.getByRole('radio', { name: 'English' })).toBeHidden();
  await expect(head(page)).toBeHidden();

  await expect(page.locator('html')).toHaveCSS('background-color', WHITE);
  await expect(page.getByRole('main')).toHaveCSS('background-color', WHITE);
  // the exchanges that are over are gray on the screen
  const answers = chat(page).getByText('Alex lives in a small harbor, by the sea.');
  await expect(answers).toHaveCount(2);
  for (const text of [name, address, ...(await answers.all())]) await expect(text).toHaveCSS('color', BLACK);
});

test('takes as many sheets as the conversation needs, and keeps a question with its answer', async ({
  browserName,
  page,
}) => {
  test.skip(browserName !== 'chromium', 'Playwright makes the sheets with Chromium alone');
  api = await startPageApi();
  await openPage(page, 1440, 900);
  const countSheets = async () => {
    const pdf = await page.pdf({ format: 'A4' });
    return pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length;
  };
  expect(await countSheets()).toBe(1);

  await askLongQuestion(page, api, 'Which buoys are there?');
  expect(await countSheets()).toBe(2);
  await print(page);
  const question = chat(page).getByRole('heading', { name: 'Which buoys are there?' });
  await expect(question.locator('..')).toHaveCSS('break-after', 'avoid');
});

test('writes the address of an external link after it, and the end of a long line of code', async ({ page }) => {
  api = await startPageApi();
  const code = 'const boat = createBoat({ sails: 3, color: "red", harbor: "north", captain: "Alex", crew: ["Sam"] });';
  const content = `Ask the [harbor master](https://harbor.test/rules) or :intent-link[read them]{input="rules" payload=rules autoSend=true}.\n\n\`\`\`\n${code}\n\`\`\``;
  api.handlers.userMessage = (_message, socket) => {
    socket.sendResponses({
      buttons: [{ text: { en: 'Skills', fr: 'Compétences' } }],
      responses: [serverText('rules', content)],
    });
  };
  await openPage(page, 1440, 900);
  await askAndWait(page, 'What are the rules?');
  await print(page);

  const contentAfter = (link: Locator) => link.evaluate((element) => getComputedStyle(element, '::after').content);
  expect(await contentAfter(chat(page).getByRole('link', { name: 'harbor master' }))).toContain(
    'https://harbor.test/rules',
  );
  expect(await contentAfter(chat(page).getByText('read them'))).toBe('none');

  const block = chat(page).locator('pre');
  expect(await block.evaluate((pre) => pre.scrollWidth - pre.clientWidth)).toBeLessThanOrEqual(0);
});

test('prints every card of the skills, one under the other', async ({ page }) => {
  api = await startDeckApi();
  await openAnswer(page, { height: 900, width: 1440 });
  await expect(deck(page)).toBeVisible();
  await print(page);

  const cards = deck(page).locator('article');
  await expect(cards).toHaveCount(3);
  for (const card of await cards.all()) {
    await expect(card.getByRole('button', { includeHidden: true }).first()).toBeVisible();
    await expect(card).toHaveCSS('break-inside', 'avoid');
  }
  await expectOneUnderTheOther(cards);
  await expect(deck(page).getByRole('button', { name: 'Next card' })).toBeHidden();
});

test('prints a career in the order of the screen, with the whole text of its cards', async ({ page }) => {
  await page.clock.setFixedTime(DENSE_TIMELINE_NOW);
  api = await startLayoutApi({ content: { events: DENSE_TIMELINE }, date: DATE, id: 'timeline', type: 'TIMELINE' });
  await openAnswer(page, { height: 900, width: 1440 });
  const career = page.getByRole('region', { name: 'Career, most recent first' });
  const cards = career.locator('article');
  const items = career.locator('[data-id]'); // the cards, and the lists of the short steps
  const order = () => items.evaluateAll((all) => all.map((item) => item.getAttribute('data-id')));
  await expect(career).toBeVisible();
  const orderOnScreen = await order();
  expect(orderOnScreen).toHaveLength(20);
  await print(page);

  await expectOneUnderTheOther(items);
  for (const text of await cards.locator('p').all()) {
    expect(await text.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1);
  }
  await expect(cards.getByRole('button', { name: /^Read more/ }).first()).toBeHidden();
  await expect(career.locator('svg')).toBeHidden();
  // read last: a whole text makes its card higher, and the page learns it a moment after the change of media
  expect(await order()).toStrictEqual(orderOnScreen);
});

test('prints the open detail of an event in place of the conversation, with everything unfolded', async ({ page }) => {
  const event: TimelineEvent = {
    captures: ['http://pictures.test/1.svg'],
    id: 'acme',
    skills: [{ id: 'react', name: 'React', text: 'The dashboard of the robots.', usageRatio: 1 }],
    start: '2020-01-01T00:00:00.000Z',
    text: 'Alex built fictional robots, one after the other. '.repeat(60),
    title: 'Acme Robotics',
  };
  api = await startLayoutApi({ content: event, date: DATE, id: 'event', type: 'EVENT' });
  await openAnswer(page, { height: 900, width: 1440 });
  await page.getByRole('button', { name: 'Read more: Acme Robotics' }).click();
  const detail = page.getByRole('dialog', { exact: true, name: 'Acme Robotics' });
  await expect(detail.getByText('The dashboard of the robots.')).toBeHidden();
  await print(page);

  await expect(detail.getByText('The dashboard of the robots.')).toBeVisible();
  await expect(detail.getByRole('button', { name: 'Close' })).toBeHidden();
  await expect(chat(page)).toBeHidden();
  await expectOneUnderTheOther(page.getByRole('heading', { level: 1, name: NAME }).or(detail));
  // as long as its text: no part of it is left to scroll to
  expect(await detail.evaluate((dialog) => dialog.scrollHeight - dialog.clientHeight)).toBeLessThanOrEqual(0);
  expect((await detail.boundingBox())?.height).toBeGreaterThan(PAPER.height);

  await page.emulateMedia({ media: 'screen' });
  await page.setViewportSize({ height: 900, width: 1440 });
  await detail.getByRole('button', { name: 'Enlarge capture' }).click();
  await print(page);
  await expect(page.getByRole('dialog', { name: 'Acme Robotics, captures' })).toBeVisible();
  await expect(detail).toBeHidden();
});
