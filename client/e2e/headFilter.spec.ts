/** The cells that the head is made of, which merge into larger ones under the mouse. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { Point } from '../src/headEngine/types.ts';

import { serverText } from '../test/helpers/textMessages.ts';
import { ask, boxOf, openPageAt } from './helpers/chatPage.ts';
import {
  expectActivity,
  HEAD_TEST_TIMEOUT,
  HEAD_WAIT,
  needWebgl2,
  NOT_FROZEN,
  setEvenFrames,
  SMALL_PAGE,
} from './helpers/headPage.ts';
import { headOf, readImage } from './helpers/headPixels.ts';
import { headSlot } from './helpers/headSlot.ts';
import { SHORT_ANSWER_QUESTION, startRealisticApi, TIMELINE } from './helpers/realisticApi.ts';
import { testWith } from './helpers/test.ts';

const test = testWith(startRealisticApi);

test.describe.configure(HEAD_TEST_TIMEOUT);
test.use({ hasWebgl2: true, storageState: NOT_FROZEN });

/** How small the cells are around a place, from 0 to 1: the share of the image where they have edges. */
async function readFineness(page: Page, { x, y }: Point): Promise<number> {
  const around = (await readImage(page)).filter((block) => Math.hypot(block.x + 5 - x, block.y + 5 - y) < 30);
  return headOf(around).length / around.length;
}

test('keeps its cells merged under a mouse that does not move, through an answer and its timeline', async ({
  api,
  browserName,
  page,
}) => {
  await setEvenFrames(page);
  await needWebgl2(page, browserName);
  api.handlers.userMessage = (_message, socket) => {
    // a long text: the head must still be speaking when the test has read two images
    socket.sendResponses({ responses: [serverText('text', 'The boats of the harbor. '.repeat(20)), TIMELINE] });
  };
  await openPageAt(page, ...SMALL_PAGE);
  await expectActivity(page, 'idle');
  const slot = await boxOf(headSlot(page));
  const cheek = { x: slot.x + slot.width / 2, y: slot.y + 0.4 * slot.height };
  expect(await readFineness(page, cheek)).toBeGreaterThan(0.8);

  await page.mouse.move(cheek.x, cheek.y);
  await expect.poll(() => readFineness(page, cheek), HEAD_WAIT).toBeLessThan(0.65);

  await ask(page, SHORT_ANSWER_QUESTION);
  for (const activity of ['speaking', 'reading'] as const) {
    await expectActivity(page, activity);
    await page.waitForTimeout(700); // long enough for the cells to split again, if they did
    await expectActivity(page, activity);
    expect(await readFineness(page, cheek)).toBeLessThan(0.65);
  }
});
