/** The filter of the head, drawn by the real shaders: its cells merge into larger ones under the mouse. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import type { Point } from '../src/headEngine/types.ts';

import { serverText } from '../test/helpers/textMessages.ts';
import { ask, boxOf } from './helpers/chatPage.ts';
import { expectActivity, HEAD_TEST_TIMEOUT, HEAD_WAIT, needWebgl2, setEvenFrames } from './helpers/headPage.ts';
import { readImage } from './helpers/headPixels.ts';
import { headSlot } from './helpers/headSlot.ts';
import { openPage, SHORT_QUESTION, startPageApi, TIMELINE } from './helpers/pageApi.ts';
import { testWith } from './helpers/testWith.ts';

const test = testWith(startPageApi);

test.describe.configure(HEAD_TEST_TIMEOUT);
test.use({ hasWebgl2: true, storageState: { cookies: [], origins: [] } }); // a head that moves

/** The share of the image that has edges around a place: the cells have some everywhere, the large ones have fewer. */
async function readFineness(page: Page, { x, y }: Point): Promise<number> {
  const around = (await readImage(page)).filter((block) => Math.hypot(block.x + 5 - x, block.y + 5 - y) < 30);
  return around.filter(({ isCells }) => isCells).length / around.length;
}

test('stays closed under a mouse that does not move, through an answer and its timeline', async ({
  api,
  browserName,
  page,
}) => {
  await setEvenFrames(page);
  await needWebgl2(page, browserName);
  api.handlers.userMessage = (_message, socket) => {
    // long enough for the head to speak while the test reads two images
    socket.sendResponses({ responses: [serverText('text', 'The boats of the harbor. '.repeat(20)), TIMELINE] });
  };
  await openPage(page, 620, 340);
  await expectActivity(page, 'idle');
  const slot = await boxOf(headSlot(page));
  const cheek = { x: slot.x + slot.width / 2, y: slot.y + 0.4 * slot.height };
  expect(await readFineness(page, cheek)).toBeGreaterThan(0.8);

  await page.mouse.move(cheek.x, cheek.y);
  await expect.poll(() => readFineness(page, cheek), HEAD_WAIT).toBeLessThan(0.65);

  await ask(page, SHORT_QUESTION);
  for (const activity of ['speaking', 'reading']) {
    await expectActivity(page, activity);
    await page.waitForTimeout(700); // the filter would open
    await expectActivity(page, activity);
    expect(await readFineness(page, cheek)).toBeLessThan(0.65);
  }
});
