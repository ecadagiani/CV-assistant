import type { Page } from '@playwright/test';

import { test as base } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

import { SESSION_COOKIE, startFakeApi } from './fakeApi.ts';

export { expect } from '@playwright/test';

/** Each test has its own fake API, so that none sees what another one changed. */
export const test = base.extend<{ api: FakeApi }>({
  api: [
    // eslint-disable-next-line no-empty-pattern -- Playwright reads in this pattern the fixtures that this one needs
    async ({}, use) => {
      const { api, close } = await startFakeApi();
      await use(api);
      await close();
    },
    // started even for a test that does not read it
    { auto: true },
  ],
});

/** Gives the browser the session cookie, as a login would, then opens the admin at `hash`. */
export async function openSignedIn(page: Page, hash = ''): Promise<void> {
  // a cookie ignores the port: the one of vite preview gets it
  await page.context().addCookies([{ ...SESSION_COOKIE, domain: 'localhost', path: '/api/admin' }]);
  await page.goto(`/admin/${hash}`);
}
