/**
 * The `test` of every journey: a new fake API for each test, so that no test sees what another one changed.
 */
import type { Page } from '@playwright/test';

import { test as base } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

import { SESSION_COOKIE, startFakeApi } from './fakeApi.ts';

export { expect } from '@playwright/test';

export const test = base.extend<{ api: FakeApi }>({
  // auto: started for every test, even one that does not read it
  api: [
    // eslint-disable-next-line no-empty-pattern -- Playwright reads from this pattern the fixtures a fixture needs: none
    async ({}, use) => {
      const api = await startFakeApi();
      await use(api);
      await api.close();
    },
    { auto: true },
  ],
});

/** Gives the browser the session cookie, as a login would, then opens the admin at `hash`. */
export async function openSignedIn(page: Page, hash = ''): Promise<void> {
  // a cookie ignores the port: the one of vite preview gets it
  await page.context().addCookies([{ ...SESSION_COOKIE, domain: 'localhost', path: '/api/admin' }]);
  await page.goto(`/admin/${hash}`);
}
