/** The page on paper: the conversation alone, in full, without anything that only works on a screen. */
import type { Locator, Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { TimelineEvent } from '@cv-assistant/contract/payloads.ts';

import type { FakeApi } from './helpers/fakeApi.ts';

import { DATE, serverText } from '../test/helpers/textMessages.ts';
import { chat, chatInput, openPageAt, ownerName, suggestedReply } from './helpers/chatPage.ts';
import { DENSE_TIMELINE_NOW, startTimelineApi, timeline } from './helpers/denseTimeline.ts';
import { SKILLS_BUTTON } from './helpers/fakeApi.ts';
import { head, HEAD_WAIT } from './helpers/headPage.ts';
import { DESKTOP, openAnswer, startOneAnswerApi } from './helpers/oneAnswerApi.ts';
import {
  askAndWait,
  askForLongAnswer,
  GREETING,
  SHORT_ANSWER,
  SHORT_ANSWER_QUESTION,
  startRealisticApi,
} from './helpers/realisticApi.ts';
import { hiddenWidth } from './helpers/scroll.ts';
import { deck, startDeckApi } from './helpers/skillDeck.ts';
import { test } from './helpers/test.ts';

/** A sheet of A4, without its margins. */
const PAPER = { height: 1000, width: 718 };
const BLACK = 'rgb(0, 0, 0)';
const WHITE = 'rgb(255, 255, 255)';

/** Its text is longer than a sheet. */
const EVENT: TimelineEvent = {
  captures: ['http://pictures.test/1.svg'],
  id: 'acme',
  skills: [{ id: 'react', name: 'React', text: 'The dashboard of the robots.', usageRatio: 1 }],
  start: '2020-01-01T00:00:00.000Z',
  text: 'Alex built fictional robots, one after the other. '.repeat(60),
  title: 'Acme Robotics',
};

let api: FakeApi | undefined;

test.use({ colorScheme: 'dark' });

test.afterEach(async () => {
  await api?.close(); // a skipped test has none
});

/** Lays the page out on a sheet. The media changes first: the screen itself is never as narrow as the sheet. */
async function print(page: Page) {
  await page.emulateMedia({ media: 'print' });
  await page.setViewportSize(PAPER);
}

/** Checks that each part is under the one before it, and that all of them fit in the width of the sheet. */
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
  api = await startRealisticApi();
  await openPageAt(page, 1440, 900);
  await askAndWait(page, SHORT_ANSWER_QUESTION);
  await askAndWait(page, 'And in winter?');
  await expect(head(page)).toBeVisible(HEAD_WAIT);

  await print(page);

  const address = page.getByText(new URL(page.url()).host, { exact: true });
  await expect(address).toBeVisible();
  await expectOneUnderTheOther(ownerName(page).or(chat(page).getByText(GREETING)));

  await expect(chatInput(page)).toBeHidden();
  await expect(suggestedReply(page, 'Skills')).toBeHidden();
  await expect(page.getByRole('radio', { name: 'English' })).toBeHidden();
  await expect(head(page)).toBeHidden();

  await expect(page.locator('html')).toHaveCSS('background-color', WHITE);
  await expect(page.getByRole('main')).toHaveCSS('background-color', WHITE);
  // on the screen, every answer but the last one is gray
  const answers = chat(page).getByText(SHORT_ANSWER);
  await expect(answers).toHaveCount(2);
  for (const text of [ownerName(page), address, ...(await answers.all())]) await expect(text).toHaveCSS('color', BLACK);
});

test('takes as many sheets as the conversation needs, and keeps a question with its answer', async ({
  browserName,
  page,
}) => {
  test.skip(browserName !== 'chromium', 'Playwright makes a PDF only in Chromium');
  api = await startRealisticApi();
  await openPageAt(page, 1440, 900);
  const countSheets = async () => {
    const pdf = await page.pdf({ format: 'A4' });
    return pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length;
  };
  expect(await countSheets()).toBe(1);

  await askForLongAnswer(page, api, 'Which buoys are there?');
  expect(await countSheets()).toBe(2);

  await print(page);
  const question = chat(page).getByRole('heading', { name: 'Which buoys are there?' });
  await expect(question.locator('..')).toHaveCSS('break-after', 'avoid');
});

test('prints the address of an external link after it, and a long line of code to its end', async ({ page }) => {
  const code = 'const boat = createBoat({ sails: 3, color: "red", harbor: "north", captain: "Alex", crew: ["Sam"] });';
  const rules = `Ask the [harbor master](https://harbor.test/rules) or :intent-link[read them]{input="rules" payload=rules autoSend=true}.\n\n\`\`\`\n${code}\n\`\`\``;
  api = await startRealisticApi();
  api.handlers.userMessage = (_message, socket) => {
    socket.sendResponses({ buttons: [SKILLS_BUTTON], responses: [serverText('rules', rules)] });
  };
  await openPageAt(page, 1440, 900);
  await askAndWait(page, 'What are the rules?');

  await print(page);

  const contentAfter = (link: Locator) => link.evaluate((element) => getComputedStyle(element, '::after').content);
  expect(await contentAfter(chat(page).getByRole('link', { name: 'harbor master' }))).toContain(
    'https://harbor.test/rules',
  );
  expect(await contentAfter(chat(page).getByText('read them'))).toBe('none');
  expect(await hiddenWidth(chat(page).locator('pre'))).toBe(0);
});

test('prints every card of the skills, one under the other', async ({ page }) => {
  api = await startDeckApi();
  await openAnswer(page, DESKTOP);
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
  api = await startTimelineApi();
  await openAnswer(page, DESKTOP);
  const cards = timeline(page).locator('article');
  const items = timeline(page).locator('[data-id]'); // the cards, and the lists of the short steps
  const readOrder = () => items.evaluateAll((all) => all.map((item) => item.getAttribute('data-id')));
  await expect(timeline(page)).toBeVisible();
  const orderOnScreen = await readOrder();
  expect(orderOnScreen).toHaveLength(20);

  await print(page);

  await expectOneUnderTheOther(items);
  for (const text of await cards.locator('p').all()) {
    expect(await text.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(1);
  }
  await expect(cards.getByRole('button', { name: /^Read more/ }).first()).toBeHidden();
  await expect(timeline(page).locator('svg')).toBeHidden();
  // checked last: the cards get taller with their whole text, and the page only measures them a moment later
  expect(await readOrder()).toStrictEqual(orderOnScreen);
});

test('prints the open detail of an event in place of the conversation, with everything unfolded', async ({ page }) => {
  api = await startOneAnswerApi({ content: EVENT, date: DATE, id: 'event', type: 'EVENT' });
  await openAnswer(page, DESKTOP);
  await page.getByRole('button', { name: 'Read more: Acme Robotics' }).click();
  const detail = page.getByRole('dialog', { exact: true, name: 'Acme Robotics' });
  await expect(detail.getByText('The dashboard of the robots.')).toBeHidden();

  await print(page);
  await expect(detail.getByText('The dashboard of the robots.')).toBeVisible();
  await expect(detail.getByRole('button', { name: 'Close' })).toBeHidden();
  await expect(chat(page)).toBeHidden();
  await expectOneUnderTheOther(ownerName(page).or(detail));
  // as tall as its text, with nothing left to scroll to
  expect(await detail.evaluate((dialog) => dialog.scrollHeight - dialog.clientHeight)).toBeLessThanOrEqual(0);
  expect((await detail.boundingBox())?.height).toBeGreaterThan(PAPER.height);

  // a screenshot, enlarged over the detail, takes its place
  await page.emulateMedia({ media: 'screen' });
  await page.setViewportSize(DESKTOP);
  await detail.getByRole('button', { name: 'Enlarge screenshot' }).click();
  await print(page);
  await expect(page.getByRole('dialog', { name: 'Acme Robotics, screenshots' })).toBeVisible();
  await expect(detail).toBeHidden();
});
