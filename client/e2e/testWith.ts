import { test } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

/**
 * The `test` of a spec whose page talks to a fake API. Each test has an API of its own, which it can take as `api`: it
 * starts before the hooks of the spec, and stops once the page is closed.
 */
export const testWith = (startApi: () => Promise<FakeApi>) =>
  test.extend<{ api: FakeApi }>({
    api: [
      // eslint-disable-next-line no-empty-pattern -- Playwright reads in this pattern what the fixture needs: nothing
      async ({}, provide) => {
        const api = await startApi();
        await provide(api);
        await api.close();
      },
      { auto: true },
    ],
  });
