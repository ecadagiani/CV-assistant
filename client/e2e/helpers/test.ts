/** The `test` of the browser tests: without WebGL2 by default, and with a fake API when the page needs one. */
import { test as base } from '@playwright/test';

import type { FakeApi } from './fakeApi.ts';

/**
 * Without a graphics card, the processor draws the head, and its first image blocks the page for seconds. So the page
 * shows the flat image of the head, unless a spec asks for the real one with `hasWebgl2`.
 */
export const test = base.extend<{ hasWebgl2: boolean }>({
  context: async ({ context, hasWebgl2 }, provide) => {
    if (!hasWebgl2) await context.addInitScript(removeWebgl2);
    await provide(context);
  },
  hasWebgl2: [false, { option: true }],
});

/** The same `test`, with a fake API started for each test, which can take it as `api`. */
export const testWith = (startApi: () => Promise<FakeApi>) =>
  test.extend<{ api: FakeApi }>({
    api: [
      // eslint-disable-next-line no-empty-pattern -- Playwright reads there the fixtures that this one needs: none
      async ({}, provide) => {
        const api = await startApi();
        await provide(api);
        await api.close();
      },
      { auto: true },
    ],
  });

/** Runs in the page, before its first script. */
export function removeWebgl2(): void {
  type GetContext = (this: HTMLCanvasElement, kind: string, ...options: unknown[]) => unknown;
  const getContext = Reflect.get(HTMLCanvasElement.prototype, 'getContext') as GetContext;
  const getOtherContext: GetContext = function getOtherContext(kind, ...options) {
    return kind === 'webgl2' ? null : getContext.call(this, kind, ...options);
  };
  Reflect.set(HTMLCanvasElement.prototype, 'getContext', getOtherContext);
}
