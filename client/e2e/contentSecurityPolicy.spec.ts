/** The page under the Content-Security-Policy of production, where the API serves the build: `vite preview` sends none. */
import { expect, test } from '@playwright/test';
import helmet from 'helmet';

import type { FakeApi } from './fakeApi.ts';

import { ask, chat } from './chatPage.ts';
import { LONG_QUESTION, openPage, startPageApi } from './pageApi.ts';
import { FAKE_API_PORT } from './ports.ts';

const API = `localhost:${String(FAKE_API_PORT)}`;
/**
 * The directives of helmet, which the API sends as they are (a test of api/src/startup/app checks it), except two: here
 * the chat is on another port than the page, and without HTTPS.
 */
const DIRECTIVES = {
  ...helmet.contentSecurityPolicy.getDefaultDirectives(),
  'connect-src': [`http://${API}`, `ws://${API}`],
};
const POLICY = Object.entries(DIRECTIVES)
  .filter(([name]) => name !== 'upgrade-insecure-requests')
  .map(([name, sources]) => [name, ...sources].join(' '))
  .join(';');

let api: FakeApi;

test.beforeEach(async () => {
  api = await startPageApi();
});

test.afterEach(async () => {
  await api.close();
});

test('asks for nothing that the policy of production refuses', async ({ browserName, context, page }) => {
  await page.route('/', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ headers: { ...response.headers(), 'content-security-policy': POLICY }, response });
  });
  // Chromium no longer knows that such a page comes from this computer, and asks before it lets it talk to the API
  if (browserName === 'chromium') await context.grantPermissions(['local-network-access']);
  await page.addInitScript(() => {
    const refused: string[] = [];
    Object.assign(window, { refused });
    document.addEventListener('securitypolicyviolation', ({ blockedURI, effectiveDirective }) => {
      refused.push(`${effectiveDirective} ${blockedURI}`);
    });
  });
  const readRefused = () => page.evaluate(() => (window as unknown as { refused: string[] }).refused);

  await openPage(page, 1440, 900);
  await ask(page, LONG_QUESTION);
  // the code of the layouts comes with the first one
  await expect(chat(page).getByRole('heading', { name: 'Acme Robotics' })).toBeVisible();
  expect(await readRefused()).toStrictEqual([]);

  // the browser applies the policy: it refuses a script in the page
  await page.evaluate(() => {
    const script = document.createElement('script');
    script.textContent = 'document.title = "refused"';
    document.head.append(script);
  });
  await expect.poll(readRefused).toStrictEqual(['script-src-elem inline']);
});
