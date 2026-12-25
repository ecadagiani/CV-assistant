/** The head that does not move: the visitor asks for less motion or froze it, or the browser cannot draw it in 3D. */
import { expect } from '@playwright/test';

import { DATE } from '../test/helpers/textMessages.ts';
import { ask, chatInput, openPageAt } from './helpers/chatPage.ts';
import {
  collectErrors,
  countFrames,
  expectActivity,
  HEAD_TEST_TIMEOUT,
  HEAD_WAIT,
  needWebgl2,
  NOT_FROZEN,
  setEvenFrames,
  SMALL_PAGE,
  waitForFade,
} from './helpers/headPage.ts';
import { headOf, readImage } from './helpers/headPixels.ts';
import { askAndWait, SHORT_ANSWER_QUESTION, startRealisticApi } from './helpers/realisticApi.ts';
import { wheel } from './helpers/scroll.ts';
import { removeWebgl2, testWith } from './helpers/test.ts';

const test = testWith(startRealisticApi);
let errors: string[];

test.describe.configure(HEAD_TEST_TIMEOUT);
test.use({ hasWebgl2: true });

test.beforeEach(async ({ page }) => {
  errors = collectErrors(page);
  await setEvenFrames(page);
});

test.describe('for a visitor who asks for less motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' }, storageState: NOT_FROZEN });

  test('is a still image, drawn again only when the visitor does something', async ({ browserName, page }) => {
    await openPageAt(page, ...SMALL_PAGE);
    await needWebgl2(page, browserName);
    await expectActivity(page, 'idle');
    expect(await countFrames(page, 500)).toBe(0);

    await chatInput(page).fill('Where');
    await expectActivity(page, 'listening');
    expect(await countFrames(page, 500)).toBe(0);

    await chatInput(page).blur(); // the draft stays in it
    await expectActivity(page, 'idle');

    await askAndWait(page, SHORT_ANSWER_QUESTION);
    await expectActivity(page, 'idle');
    expect(await countFrames(page, 500)).toBe(0);
    expect(errors).toStrictEqual([]);
  });
});

test('looks at an open picture until the visitor closes it', async ({ api, browserName, page }) => {
  api.handlers.userMessage = (_message, socket) => {
    const src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"/>';
    socket.sendResponses({
      responses: [
        {
          content: { alt: 'A robot', height: 200, src, width: 300 },
          date: DATE,
          id: 'picture',
          type: 'IMAGE',
        },
      ],
    });
  };
  await openPageAt(page, 1440, 900);
  await needWebgl2(page, browserName);
  await ask(page, SHORT_ANSWER_QUESTION);
  const picture = page.getByRole('button', { name: 'A robot, enlarge' });
  await expect(picture).toBeVisible();
  await expectActivity(page, 'idle');

  await picture.click();
  await expectActivity(page, 'reading');

  await page.getByRole('button', { name: 'Close' }).click();
  await expectActivity(page, 'idle');
});

test('reads along with a visitor who goes far above, until the last answer is in view again', async ({
  browserName,
  page,
}) => {
  await openPageAt(page, 1440, 500);
  await needWebgl2(page, browserName);
  for (let count = 0; count < 4; count += 1) await askAndWait(page, SHORT_ANSWER_QUESTION);
  await expectActivity(page, 'idle');

  await wheel(page, -5000);
  await expectActivity(page, 'reading');
  await wheel(page, 5000);
  await expectActivity(page, 'idle');

  await wheel(page, -5000);
  await expectActivity(page, 'reading');
  await page.setViewportSize({ height: 1400, width: 1440 }); // it shows the whole conversation
  await expectActivity(page, 'idle');
});

test('is hidden in forced colors', async ({ browserName, page }) => {
  test.skip(browserName === 'webkit', 'Safari has no such setting');
  await page.emulateMedia({ forcedColors: 'active' });

  await openPageAt(page, ...SMALL_PAGE);
  await askAndWait(page, SHORT_ANSWER_QUESTION);

  await expect(page.locator('[aria-hidden] > canvas')).toHaveCount(1, HEAD_WAIT);
  await expect(page.locator('[aria-hidden] > canvas')).toBeHidden();
});

for (const [reason, breakWebgl] of [
  ['has no WebGL2', removeWebgl2],
  [
    'refuses its shaders',
    () => {
      const shaderSource = Reflect.get(WebGL2RenderingContext.prototype, 'shaderSource');
      const writeNonsense: typeof shaderSource = function writeNonsense(this: WebGL2RenderingContext, shader, source) {
        shaderSource.call(this, shader, `${source} nonsense`);
      };
      Reflect.set(WebGL2RenderingContext.prototype, 'shaderSource', writeNonsense);
    },
  ],
] as const) {
  test(`is a flat image when the browser ${reason}`, async ({ page }) => {
    await page.addInitScript(breakWebgl);

    await openPageAt(page, ...SMALL_PAGE);

    await expectActivity(page, 'flat');
    await waitForFade(page);
    expect(headOf(await readImage(page)).length).toBeGreaterThan(20);
    await askAndWait(page, SHORT_ANSWER_QUESTION);
    // the only error is the one that says why the head is flat
    expect(errors.filter((error) => !error.startsWith('The head is drawn flat'))).toStrictEqual([]);
  });
}
