/** The head that does not move, played against the real client: the visitor froze it, or the browser cannot draw it. */
import { expect, test } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

import { ask, chatInput } from './chatPage.ts';
import {
  collectErrors,
  countFrames,
  expectActivity,
  HEAD_TEST_TIMEOUT,
  HEAD_WAIT,
  needWebgl2,
  setEvenFrames,
} from './headPage.ts';
import { readImage } from './headPixels.ts';
import { askAndWait, openPage, SHORT_QUESTION, startPageApi } from './pageApi.ts';
import { wheel } from './scroll.ts';

const SIZE = [620, 340] as const;

let api: FakeApi;
let errors: string[];

test.describe.configure(HEAD_TEST_TIMEOUT);

test.beforeEach(async ({ page }) => {
  api = await startPageApi();
  errors = collectErrors(page);
  await setEvenFrames(page);
});

test.afterEach(async () => {
  await api.close();
});

test.describe('for a visitor who asks for less motion', () => {
  // not frozen, as it is in every other test of this file
  test.use({ contextOptions: { reducedMotion: 'reduce' }, storageState: { cookies: [], origins: [] } });

  test('is one image, that follows them and draws nothing between two of their actions', async ({
    browserName,
    page,
  }) => {
    await openPage(page, ...SIZE);
    await needWebgl2(page, browserName);
    await expectActivity(page, 'idle');
    expect(await countFrames(page, 500)).toBe(0);

    await chatInput(page).fill('Where');
    await expectActivity(page, 'listening');
    expect(await countFrames(page, 500)).toBe(0);

    await askAndWait(page, SHORT_QUESTION);
    await expectActivity(page, 'idle');
    expect(await countFrames(page, 500)).toBe(0);
    expect(errors).toStrictEqual([]);
  });
});

test('looks at a picture that is open over the page, until the visitor closes it', async ({ browserName, page }) => {
  api.handlers.userMessage = (_message, socket) => {
    const src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"/>';
    socket.sendResponses({
      responses: [
        {
          content: { alt: 'A robot', height: 200, src, width: 300 },
          date: '2026-12-07T10:00:00.000Z',
          id: 'picture',
          type: 'IMAGE',
        },
      ],
    });
  };
  await openPage(page, 1440, 900);
  await needWebgl2(page, browserName);
  await ask(page, SHORT_QUESTION);
  const picture = page.getByRole('button', { name: 'A robot, enlarge' });
  await expect(picture).toBeVisible();
  await expectActivity(page, 'idle');

  await picture.click();
  await expectActivity(page, 'reading');

  await page.getByRole('button', { name: 'Close' }).click();
  await expectActivity(page, 'idle');
});

test('leaves a visitor who reads far above, until they see the last answer again', async ({ browserName, page }) => {
  await openPage(page, 1440, 500);
  await needWebgl2(page, browserName);
  for (let count = 0; count < 4; count += 1) await askAndWait(page, SHORT_QUESTION);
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

test('is hidden from a visitor who chose the colors of the pages', async ({ browserName, page }) => {
  test.skip(browserName === 'webkit', 'Safari has no such setting');
  await page.emulateMedia({ forcedColors: 'active' });
  await openPage(page, ...SIZE);
  await askAndWait(page, SHORT_QUESTION);

  await expect(page.locator('[aria-hidden] > canvas')).toHaveCount(1, HEAD_WAIT);
  await expect(page.locator('[aria-hidden] > canvas')).toBeHidden();
});

for (const [reason, breakWebgl] of [
  [
    'has no WebGL2',
    () => {
      type GetContext = (this: HTMLCanvasElement, kind: string) => unknown;
      const getContext = Reflect.get(HTMLCanvasElement.prototype, 'getContext') as GetContext;
      const getOther: GetContext = function getOther(kind) {
        return kind === 'webgl2' ? null : getContext.call(this, kind);
      };
      Reflect.set(HTMLCanvasElement.prototype, 'getContext', getOther);
    },
  ],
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
  test(`is a flat image where the browser ${reason}`, async ({ page }) => {
    await page.addInitScript(breakWebgl);
    await openPage(page, ...SIZE);
    await expectActivity(page, 'still');
    await page.waitForTimeout(700); // it fades in

    expect((await readImage(page)).filter(({ isCells }) => isCells).length).toBeGreaterThan(20);
    await askAndWait(page, SHORT_QUESTION);
    // it says why
    expect(errors.filter((error) => !error.startsWith('The head is drawn flat'))).toStrictEqual([]);
  });
}
