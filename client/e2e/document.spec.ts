/** What the page gives besides the application: its icons, the card of a shared link, the licenses, and no JavaScript. */
import type { Page } from '@playwright/test';

import { expect } from '@playwright/test';

import { test } from './helpers/test.ts';

/** The type of a file of the site. A missing file would answer too, with the page itself. */
async function typeOf(page: Page, path: string): Promise<string | undefined> {
  const response = await page.request.get(path);
  expect(response.ok()).toBe(true);
  return response.headers()['content-type'];
}

test.describe('the files that the page names', () => {
  // the application changes nothing here, and would ask for the API. No storage either: Playwright writes it by a script
  test.use({ javaScriptEnabled: false, storageState: { cookies: [], origins: [] } });

  test('gives an icon to every browser', async ({ page }) => {
    await page.goto('/');

    const icons = await page
      .locator('link[rel="icon"], link[rel="apple-touch-icon"]')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
    expect(icons).toStrictEqual(['/favicon.ico', '/icon.svg', '/apple-touch-icon.png']);
    for (const icon of icons) expect(await typeOf(page, icon)).toMatch(/^image\//);
  });

  test('gives a picture to a shared link', async ({ page }) => {
    await page.goto('/');

    const picture = await page.locator('meta[property="og:image"]').getAttribute('content');
    const { origin, pathname } = new URL(picture ?? '');
    expect(origin).toBe('https://ecadagiani.fr');
    expect(await typeOf(page, pathname)).toBe('image/png');
  });

  test('serves the licenses of the work that it borrows', async ({ page }) => {
    const response = await page.request.get('/licenses.txt');
    expect(response.headers()['content-type']).toContain('text/plain');
    const licenses = await response.text();
    for (const words of ['Iosevka Project Authors', 'SIL OPEN FONT LICENSE', 'David Hoskins', 'Inigo Quilez'])
      expect(licenses).toContain(words);
  });

  test('says in both languages that it needs JavaScript', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('main')).toHaveText(
      /Eden Cadagiani\s+Ce site a besoin de JavaScript\.\s+This site needs/,
    );
  });
});
