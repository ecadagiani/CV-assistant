/** The visitor who leaves the last answer, and the way back to it, played against the real client. */
import { expect, test } from '@playwright/test';
import { setTimeout as delay } from 'node:timers/promises';

import type { FakeApi } from './fakeApi.ts';

import { ask, chat } from './chatPage.ts';
import { headSlot } from './headSlot.ts';
import { askAndWait, askLongQuestion, holdAnswer, openPage, SHORT_QUESTION, startPageApi } from './pageApi.ts';
import { distanceToEnd, expectAtTop, restingPlace, scrollTop, wheel } from './scroll.ts';

const QUESTIONS = ['How does Alex draw a harbor?', 'With which compass?', 'And in the fog?'];
const [FIRST = '', QUESTION = ''] = QUESTIONS;

let api: FakeApi;

test.beforeEach(async () => {
  api = await startPageApi();
});

test.afterEach(async () => {
  await api.close();
});

test('leads exactly to the question while its answer still grows', async ({ page }) => {
  await openPage(page, 390, 844);
  await askLongQuestion(page, api, FIRST);
  const answer = holdAnswer(api);
  await ask(page, QUESTION);
  await answer.write(30);
  await expectAtTop(page, QUESTION);
  await wheel(page, -5000);

  await page.getByRole('button', { name: 'Latest answer' }).click();
  for (let count = 31; count <= 60; count += 1) {
    await answer.write(count);
    await delay(20);
  }

  await expectAtTop(page, QUESTION);
});

test('shows only while the last question is under the page', async ({ page }) => {
  await openPage(page, 1440, 900);
  await askLongQuestion(page, api, FIRST);
  await askAndWait(page, SHORT_QUESTION);
  const wayDown = page.getByRole('button', { name: 'Latest answer' });
  const lastQuestion = chat(page).getByText(SHORT_QUESTION).last();
  const bottom = await page.locator('#message-list').evaluate((list) => list.getBoundingClientRect().bottom);
  const top = (await lastQuestion.boundingBox())?.y ?? NaN;

  await wheel(page, top - bottom + 40);
  await expect(lastQuestion).toBeInViewport();
  await expect(wayDown).toHaveCount(0);

  await wheel(page, -60);
  expect((await lastQuestion.boundingBox())?.y).toBeGreaterThan(bottom);
  await expect(wayDown).toBeVisible();

  await wheel(page, 60);
  await expect(wayDown).toHaveCount(0);
  expect(await distanceToEnd(page)).toBeGreaterThan(8);
});

test('comes for an answer that grows after the smallest move up', async ({ page }) => {
  await openPage(page, 1440, 900);
  await askLongQuestion(page, api, FIRST);
  const answer = holdAnswer(api);
  await ask(page, QUESTION);
  await answer.write(3);
  await expect(chat(page).getByText('Buoy 3.').last()).toBeInViewport();
  await restingPlace(page);

  const top = await wheel(page, -5);
  expect(await distanceToEnd(page)).toBeLessThanOrEqual(8);
  await answer.write(40);

  await expect(page.getByRole('button', { name: 'New answer' })).toBeVisible();
  expect(await scrollTop(page)).toBe(top);
});

test('keeps its arrow under the pointer', async ({ page }) => {
  await openPage(page, 1440, 900);
  await askLongQuestion(page, api, FIRST);
  await askAndWait(page, SHORT_QUESTION);
  await wheel(page, -5000);
  const wayDown = page.getByRole('button', { name: 'Latest answer' });

  await wayDown.hover();

  const [box, arrow] = await wayDown.locator('span').evaluateAll((spans) =>
    spans.map((span) => {
      const { backgroundColor, color } = getComputedStyle(span);
      return { background: backgroundColor, color };
    }),
  );
  expect(arrow).toStrictEqual({ background: 'rgba(0, 0, 0, 0)', color: box?.color });
  expect(box?.color).not.toBe(box?.background);
});

test('leaves, and the head comes back, when a higher window shows the whole conversation', async ({ page }) => {
  await openPage(page, 1440, 500);
  for (let count = 0; count < 4; count += 1) await askAndWait(page, SHORT_QUESTION);
  await wheel(page, -5000);
  await expect(page.getByRole('button', { name: 'Latest answer' })).toBeVisible();
  await expect(page.locator('[data-activity="reading"]')).toBeAttached();

  await page.setViewportSize({ height: 1400, width: 1440 });

  await expect(page.locator('[data-activity="idle"]')).toBeAttached();
  await expect(page.getByRole('button', { name: 'Latest answer' })).toHaveCount(0);
});

test('gives the place of the head to a visitor who reads far above, and moves no line for it', async ({ page }) => {
  await openPage(page, 768, 1024);
  for (const question of QUESTIONS) await askLongQuestion(page, api, question);
  await expect(headSlot(page)).toBeVisible();

  await wheel(page, -900);
  await expect(headSlot(page)).toHaveCount(0);
  await expect(page.locator('[data-activity="reading"]')).toBeAttached();
  const line = chat(page).getByText('Buoy 30.', { exact: true }).nth(1);
  const place = await line.boundingBox();

  // not before the end: the head would come over the line that they read on their way down
  const position = await scrollTop(page);
  await wheel(page, 900);
  await expect(headSlot(page)).toHaveCount(0);
  expect(((await line.boundingBox())?.y ?? NaN) + (await scrollTop(page)) - position).toBeCloseTo(place?.y ?? NaN, 0);

  await wheel(page, 5000);
  await expect(headSlot(page)).toBeVisible();
  await expect(page.locator('[data-activity="idle"]')).toBeAttached();
});
