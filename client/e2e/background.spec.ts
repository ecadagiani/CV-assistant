/**
 * The 3D background, played in Chromium against the real client: three.js comes in a chunk of its own, after the
 * chat, and a browser without WebGL never downloads it.
 */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

import { startFakeApi } from './fakeApi.ts';

const DATE = '2026-12-07T10:00:00.000Z';
const WELCOME = 'Hello, I am the assistant of Alex Martin.';
const chromiumPath = process.env['PLAYWRIGHT_CHROMIUM_PATH'];

// headless Chromium has WebGL only through SwiftShader, its software renderer
test.use({
  launchOptions: {
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    ...(chromiumPath ? { executablePath: chromiumPath } : {}),
  },
});

let api: FakeApi;

test.beforeEach(async () => {
  api = await startFakeApi({
    init: (socket) => {
      socket.sendResponses({
        buttons: [],
        input: { data: {}, type: 'DEFAULT' },
        language: 'en',
        responses: [{ content: WELCOME, date: DATE, id: 'init_response0', type: 'TEXT_RESPONSE' }],
      });
    },
    start: () => ({ buttons: [], conversationId: 'conversation-1', input: null, responses: [], userId: 'user-1' }),
    userMessage: () => undefined,
  });
});

test.afterEach(async () => {
  await api.close();
});

/** The scripts the page requests other than the entry of index.html: the chunks it loads with import(). */
async function trackLazyChunks(page: Page) {
  const html = await (await page.request.get('/')).text();
  const entry = /<script type="module"[^>]* src="([^"]+)"/.exec(html)?.[1];
  if (!entry) throw new TypeError('index.html has no entry script');
  const chunks: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (request.resourceType() === 'script' && pathname !== entry) chunks.push(pathname);
  });
  return chunks;
}

test('loads the 3D scene in a chunk of its own', async ({ page }) => {
  const chunks = await trackLazyChunks(page);
  await page.goto('/');

  await expect(page.locator('#messages-container').getByText(WELCOME)).toBeVisible();
  await expect.poll(() => chunks).toContainEqual(expect.stringMatching(/\/assets\/Scene3D-.*\.js$/));
});

test('never downloads the 3D scene when the browser has no WebGL', async ({ page }) => {
  await page.addInitScript(() => {
    // eslint-disable-next-line @typescript-eslint/unbound-method -- called below with the canvas as this
    const getContext = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value(this: HTMLCanvasElement, contextId: string, options?: unknown) {
        return contextId.startsWith('webgl') ? null : getContext.call(this, contextId as '2d', options);
      },
    });
  });
  const chunks = await trackLazyChunks(page);
  await page.goto('/');

  await expect(page.locator('#messages-container').getByText(WELCOME)).toBeVisible();
  // the 2D lamp, drawn through its SVG filter
  await expect(page.locator('filter#goo')).toHaveCount(1);
  await page.waitForLoadState('networkidle');
  expect(chunks).toStrictEqual([]);
});
