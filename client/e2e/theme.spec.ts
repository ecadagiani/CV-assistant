/** The light and the dark theme, from the first paint, and the color that the browser takes for its own bars. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { serverText } from '../test/helpers/textMessages.ts';
import { chat } from './helpers/chatPage.ts';
import { startFakeApi } from './helpers/fakeApi.ts';
import { holdRequests } from './helpers/network.ts';
import { testWith } from './helpers/test.ts';

const GREETING = 'Hello, I am the assistant of Alex Martin.';
const LIGHT = { color: 'rgb(228, 229, 231)', themeColor: '#e4e5e7' };
const DARK = { color: 'rgb(31, 32, 34)', themeColor: '#1f2022' };

const test = testWith(() =>
  startFakeApi({
    init: (socket) => {
      socket.sendResponses({ input: { data: {}, type: 'DEFAULT' }, responses: [serverText('init', GREETING)] });
    },
  }),
);

/** Checks the color of the page, and the one that it gives to the bars of the browser. */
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
  test(`shows the ${theme} theme that the visitor chose, even before the application loads`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: system });
    await page.addInitScript((saved) => {
      localStorage.setItem('theme', saved);
    }, JSON.stringify(theme));
    const releaseApplication = await holdRequests(page, '**/assets/index-*.js');

    await page.goto('/', { waitUntil: 'commit' });
    await expectTheme(page, expected);
    await expect(page.locator('#root')).toBeEmpty();

    releaseApplication();
    await expect(chat(page).getByText(GREETING)).toBeVisible();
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
 * Safari can take the color of its bars from a fixed or sticky element at the middle of the top or of the bottom of the
 * window, unless it covers the whole window behind everything else (a negative z-index).
 */
const elementsThatColorTheBars = (page: Page) =>
  page.evaluate(() =>
    [1, window.innerHeight - 1].flatMap((y) =>
      document
        .elementsFromPoint(window.innerWidth / 2, y)
        .filter((element) => {
          const { position, zIndex } = getComputedStyle(element);
          const { height, width } = element.getBoundingClientRect();
          const isWholeWindow = height === window.innerHeight && width === window.innerWidth;
          return ['fixed', 'sticky'].includes(position) && !(isWholeWindow && Number(zIndex) < 0);
        })
        .map(({ id, tagName }) => `${tagName} ${id}`),
    ),
  );

test('lets nothing but the page color the bars of Safari, which follow no other color when the theme changes', async ({
  page,
}) => {
  await page.setViewportSize({ height: 844, width: 390 });
  await page.goto('/');
  await expect(chat(page).getByText(GREETING)).toBeVisible();
  expect(await elementsThatColorTheBars(page)).toStrictEqual([]);

  // over a keyboard, the page is shorter than the window
  await page.locator('html').evaluate((html) => {
    html.style.setProperty('--app-height', '400px');
  });
  await expect(page.locator('#chat-container')).toHaveCSS('height', '400px');
  expect(await elementsThatColorTheBars(page)).toStrictEqual([]);
});

test('ships both values of each color, for the parts of the page that keep one theme', async ({ page }) => {
  await page.goto('/');

  // built for older browsers, light-dark() would become variables that only follow the theme of the whole page
  const ground = await page.locator('html').evaluate((html) => getComputedStyle(html).getPropertyValue('--ground'));
  expect(ground).toContain('light-dark(');
});
