/** The page itself, around the conversation: its theme from the first paint, its failure, and the hosts it talks to. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { serverText } from '../test/helpers/textMessages.ts';
import { chat } from './helpers/chatPage.ts';
import { startFakeApi } from './helpers/fakeApi.ts';
import { CLIENT_PORT, FAKE_API_PORT } from './helpers/ports.ts';
import { testWith } from './helpers/testWith.ts';

const WELCOME = 'Hello, I am the assistant of Alex Martin.';
const LIGHT = { color: 'rgb(228, 229, 231)', themeColor: '#e4e5e7' };
const DARK = { color: 'rgb(31, 32, 34)', themeColor: '#1f2022' };

const test = testWith(() =>
  startFakeApi({
    init: (socket) => {
      socket.sendResponses({ input: { data: {}, type: 'DEFAULT' }, responses: [serverText('init', WELCOME)] });
    },
    start: () => ({ conversationId: 'conversation-1', responses: [], userId: 'user-1' }),
    userMessage: () => undefined,
  }),
);

/** Checks the color of the page, and the one that the browser gives to its own bars. */
async function expectTheme(page: Page, { color, themeColor }: typeof LIGHT): Promise<void> {
  await expect(page.locator('html')).toHaveCSS('background-color', color);
  const matching = await page.locator('meta[name="theme-color"]').evaluateAll((metas) =>
    metas
      .map((meta) => meta as HTMLMetaElement)
      .filter(({ media }) => window.matchMedia(media).matches)
      .map(({ content }) => content),
  );
  expect(matching).toStrictEqual([themeColor]);
}

for (const [theme, system, expected] of [
  ['dark', 'light', DARK],
  ['light', 'dark', LIGHT],
] as const) {
  test(`shows the ${theme} theme that the visitor chose before the application loads`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: system });
    await page.addInitScript((saved) => {
      localStorage.setItem('theme', saved);
    }, JSON.stringify(theme));
    // the script of the application arrives only once the test has seen the page without it
    const { promise: isSeen, resolve: sendApplication } = Promise.withResolvers<undefined>();
    await page.route('**/assets/index-*.js', async (route) => {
      await isSeen;
      await route.continue();
    });

    await page.goto('/', { waitUntil: 'commit' });
    await expectTheme(page, expected);
    await expect(page.locator('#root')).toBeEmpty();

    sendApplication(undefined);
    await expect(chat(page).getByText(WELCOME)).toBeVisible();
    await expectTheme(page, expected);
  });
}

test('follows the theme of the system, also when it changes', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await expectTheme(page, LIGHT);

  await page.emulateMedia({ colorScheme: 'dark' });
  await expectTheme(page, DARK);
});

/**
 * The elements at the middle of the top and of the bottom of the window that Safari can take the color of its bars from:
 * a fixed or sticky one, unless it is as large as the window and under the zero layer.
 */
const elementsThatColorTheBars = (page: Page) =>
  page.evaluate(() =>
    [1, window.innerHeight - 1].flatMap((y) =>
      document
        .elementsFromPoint(window.innerWidth / 2, y)
        .filter((element) => {
          const { position, zIndex } = getComputedStyle(element);
          const { height, width } = element.getBoundingClientRect();
          const isWindow = height === window.innerHeight && width === window.innerWidth;
          return ['fixed', 'sticky'].includes(position) && !(isWindow && Number(zIndex) < 0);
        })
        .map(({ id, tagName }) => `${tagName} ${id}`),
    ),
  );

test('leaves the bars of Safari to the color of the page, the only one that they follow when it changes', async ({
  page,
}) => {
  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto('/');
  await expect(chat(page).getByText(WELCOME)).toBeVisible();
  expect(await elementsThatColorTheBars(page)).toStrictEqual([]);

  // over a keyboard, the page is shorter than the window
  await page.locator('html').evaluate((html) => {
    html.style.setProperty('--app-height', '400px');
  });
  await expect(page.locator('#chat-container')).toHaveCSS('height', '400px');
  expect(await elementsThatColorTheBars(page)).toStrictEqual([]);
});

test('lets the visitor scroll to the button that reloads a page that failed, in a low window', async ({ page }) => {
  await page.setViewportSize({ height: 150, width: 320 });
  // the page asks for it as it starts: the page itself fails then, and not one of its messages
  await page.addInitScript(() => {
    Object.defineProperty(window, 'visualViewport', {
      get: () => {
        throw new Error('The page cannot render');
      },
    });
  });
  await page.goto('/');
  const reload = page.getByRole('button', { name: 'Reload the page' });
  await expect(reload).not.toBeInViewport();

  await page.mouse.move(160, 75);
  await page.mouse.wheel(0, 1000);
  await expect(reload).toBeInViewport({ ratio: 1 });
});

test('keeps the two values of each color, for a part of the page that has a scheme of its own', async ({ page }) => {
  await page.goto('/');

  // a build for older browsers would replace light-dark() with variables that follow the scheme of the root alone
  const ground = await page.locator('html').evaluate((html) => getComputedStyle(html).getPropertyValue('--ground'));
  expect(ground).toContain('light-dark(');
});

test('asks nothing of another host than the site and its API', async ({ page }) => {
  const hosts = new Set<string>();
  page.on('request', (request) => {
    const { host, protocol } = new URL(request.url());
    if (protocol.startsWith('http')) hosts.add(host);
  });

  await page.goto('/');
  await expect(chat(page).getByText(WELCOME)).toBeVisible();
  await page.waitForLoadState('networkidle');

  expect([...hosts].sort()).toStrictEqual([CLIENT_PORT, FAKE_API_PORT].map((port) => `localhost:${String(port)}`));
});
