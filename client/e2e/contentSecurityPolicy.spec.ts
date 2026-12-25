/** The page under the Content-Security-Policy that the API sends with it in production: `vite preview` sends none. */
import { expect } from '@playwright/test';
import helmet from 'helmet';

import { ask, chat, openPageAt } from './helpers/chatPage.ts';
import { FAKE_API_PORT } from './helpers/ports.ts';
import { startRealisticApi, TIMELINE_QUESTION } from './helpers/realisticApi.ts';
import { testWith } from './helpers/test.ts';

const API = `localhost:${String(FAKE_API_PORT)}`;
/**
 * The API sends the default directives of helmet (a test of api/src/startup/app checks it). Two of them change here,
 * where the chat is on another port than the page, and without HTTPS.
 */
const DIRECTIVES = {
  ...helmet.contentSecurityPolicy.getDefaultDirectives(),
  'connect-src': [`http://${API}`, `ws://${API}`],
};
const POLICY = Object.entries(DIRECTIVES)
  .filter(([name]) => name !== 'upgrade-insecure-requests')
  .map(([name, sources]) => [name, ...sources].join(' '))
  .join(';');

const test = testWith(startRealisticApi);

test('asks for nothing that the policy of production refuses', async ({ browserName, context, page }) => {
  await page.route('/', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ headers: { ...response.headers(), 'content-security-policy': POLICY }, response });
  });
  // a page that a test fulfills no longer counts as local for Chromium, which then asks before it calls this computer
  if (browserName === 'chromium') await context.grantPermissions(['local-network-access']);
  await page.addInitScript(() => {
    const refused: string[] = [];
    Object.assign(window, { refused });
    document.addEventListener('securitypolicyviolation', ({ blockedURI, effectiveDirective }) => {
      refused.push(`${effectiveDirective} ${blockedURI}`);
    });
  });
  const readRefused = () => page.evaluate(() => (window as unknown as { refused: string[] }).refused);

  await openPageAt(page, 1440, 900);
  await ask(page, TIMELINE_QUESTION); // its answer loads the code of the tall answers
  await expect(chat(page).getByRole('heading', { name: 'Acme Robotics' })).toBeVisible();
  expect(await readRefused()).toStrictEqual([]);

  // the browser does apply the policy: it refuses an inline script
  await page.evaluate(() => {
    const script = document.createElement('script');
    script.textContent = 'document.title = "refused"';
    document.head.append(script);
  });
  await expect.poll(readRefused).toStrictEqual(['script-src-elem inline']);
});
