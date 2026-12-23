/** The page itself, around the conversation: its theme from the first paint, and the hosts it talks to. */
import type { Page } from '@playwright/test';

import { expect, test } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

import { chat } from './chatPage.ts';
import { startFakeApi } from './fakeApi.ts';
import { CLIENT_PORT, FAKE_API_PORT } from './ports.ts';

const WELCOME = 'Hello, I am the assistant of Alex Martin.';
const LIGHT = { color: 'rgb(228, 229, 231)', themeColor: '#e4e5e7' };
const DARK = { color: 'rgb(31, 32, 34)', themeColor: '#1f2022' };

let api: FakeApi;

test.beforeEach(async () => {
  api = await startFakeApi({
    init: (socket) => {
      socket.sendResponses({
        input: { data: {}, type: 'DEFAULT' },
        // the server sends back the language that the page asked for
        language: String(api.startRequests.at(-1)?.['language']),
        responses: [{ content: WELCOME, date: '2026-12-07T10:00:00.000Z', id: 'init', type: 'TEXT_RESPONSE' }],
      });
    },
    start: () => ({ conversationId: 'conversation-1', responses: [], userId: 'user-1' }),
    userMessage: () => undefined,
  });
});

test.afterEach(async () => {
  await api.close();
});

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

test('keeps the two values of each color, for a part of the page that has a scheme of its own', async ({ page }) => {
  await page.goto('/');

  // a build for older browsers would replace light-dark() with variables that follow the scheme of the root alone
  const ground = await page.locator('html').evaluate((html) => getComputedStyle(html).getPropertyValue('--ground'));
  expect(ground).toContain('light-dark(');
});

test('keeps the language that the visitor chose', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.getByRole('radio', { name: 'Français' }).check();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');

  await page.reload();
  await expect(chat(page).getByText(WELCOME)).toBeVisible();

  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page.getByRole('radio', { name: 'Français' })).toBeChecked();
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
