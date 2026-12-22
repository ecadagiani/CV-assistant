/**
 * The 3D background of react-lava-lamp, played against the real client: three.js comes in a chunk of its
 * own, after the chat, and a browser without WebGL never downloads it.
 */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

import { startFakeApi } from './fakeApi.ts';

const DATE = '2026-12-07T10:00:00.000Z';
const WELCOME = 'Hello, I am the assistant of Alex Martin.';
const chromiumPath = process.env['PLAYWRIGHT_CHROMIUM_PATH'];
// The 3D chunk of react-lava-lamp: its name comes from the package's build, not from a promise of its API. The first
// test asserts that the page requests it: the tripwire that keeps meaningful the assertions that a page without WebGL
// or with reduced motion never does, which a renamed chunk would pass silently.
const SCENE_3D_CHUNK = /\/assets\/Scene3D-.*\.js$/;
/**
 * The SVG filter that the 2D lamp draws its blobs through. Its id also comes from the package's code: the no-WebGL
 * test, which counts one, is the tripwire for the tests that count none.
 */
const LAMP_2D_FILTER = 'filter[id^="react-lava-lamp-goo"]';
// The environment map of the scene, which the API serves from its private resources: a 1×1 Radiance HDR stands in
// for it (on the 404 of the fake API, the lamp would light the balls with its lights alone).
const ENVIRONMENT_HDR = Buffer.concat([
  Buffer.from('#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 1 +X 1\n'),
  Buffer.from([128, 128, 128, 129]),
]);

// headless Chromium has WebGL only through SwiftShader, its software renderer
test.use({
  launchOptions: async ({ browserName }, provide) => {
    await provide(
      browserName === 'chromium'
        ? {
            args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
            ...(chromiumPath ? { executablePath: chromiumPath } : {}),
          }
        : {},
    );
  },
});
const NO_SOFTWARE_WEBGL = 'only Chromium draws WebGL on a machine without a GPU';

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

test('loads the 3D scene in a chunk of its own and renders it', async ({ browserName, page }) => {
  test.skip(browserName !== 'chromium', NO_SOFTWARE_WEBGL);
  await page.route('**/images/environment3d.hdr', (route) =>
    route.fulfill({ body: ENVIRONMENT_HDR, headers: { 'Access-Control-Allow-Origin': '*' } }),
  );
  const chunks = await trackLazyChunks(page);
  const environment = page.waitForResponse('**/images/environment3d.hdr');
  await page.goto('/');

  await expect(page.locator('#messages-container').getByText(WELCOME)).toBeVisible();
  await expect.poll(() => chunks).toContainEqual(expect.stringMatching(SCENE_3D_CHUNK));
  // The scene rendered under SwiftShader: a failure would replace the canvas with the 2D lamp.
  await environment;
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.locator(LAMP_2D_FILTER)).toHaveCount(0);
});

test('keeps what the visitor types while the 3D scene loads', async ({ browserName, page }) => {
  test.skip(browserName !== 'chromium', NO_SOFTWARE_WEBGL);
  // the environment map answers only once the test lets it: until then the scene is suspended
  const { promise: typed, resolve: release } = Promise.withResolvers<undefined>();
  await page.route('**/images/environment3d.hdr', async (route) => {
    await typed;
    await route.fulfill({ body: ENVIRONMENT_HDR, headers: { 'Access-Control-Allow-Origin': '*' } });
  });
  const environment = page.waitForRequest('**/images/environment3d.hdr');
  await page.goto('/');
  await expect(page.locator('#messages-container').getByText(WELCOME)).toBeVisible();
  await environment;

  // a scene that suspended the whole page would hold this update, and React would put the textarea back to empty
  const input = page.getByRole('textbox', { name: 'Write a message to the chatbot' });
  await input.fill('Where does Alex live?');
  await expect(input).toHaveValue('Where does Alex live?');
  release(undefined);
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
  await expect(page.locator(LAMP_2D_FILTER)).toHaveCount(1);
  await page.waitForLoadState('networkidle');
  expect(chunks).not.toContainEqual(expect.stringMatching(SCENE_3D_CHUNK));
});

test('draws no lamp and paints a flat grey when the visitor asks for reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const chunks = await trackLazyChunks(page);
  await page.goto('/');

  await expect(page.locator('#messages-container').getByText(WELCOME)).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expect(page.locator('canvas')).toHaveCount(0);
  await expect(page.locator(LAMP_2D_FILTER)).toHaveCount(0);
  expect(chunks).not.toContainEqual(expect.stringMatching(SCENE_3D_CHUNK));
  // the container of the background (src/controllers/Background/styles.ts), first child of the app
  await expect(page.locator('#App > div:first-child')).toHaveCSS('background-color', 'rgb(243, 243, 243)');
});
