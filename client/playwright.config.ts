import { defineConfig, devices } from '@playwright/test';

import { CLIENT_PORT, FAKE_API_PORT } from './e2e/ports.ts';

const isCi = Boolean(process.env['CI']);
// a Chromium installed elsewhere than Playwright's cache, e.g. in a sandbox without download access
const chromiumPath = process.env['PLAYWRIGHT_CHROMIUM_PATH'];

/**
 * Without a graphics card, the processor draws the head, and works ten seconds for the first image of a page: the specs of
 * the head have a Chromium of their own, and the other one shows the flat image that needs no graphics card.
 */
const HEAD_SPECS = '**/head*.spec.ts';
/**
 * On Linux, the Chromium of the tests fits each letter to whole pixels unless told otherwise, 8 px wide instead of 7.5,
 * and every line grows by 7 %. With the usual settings of Linux, the Chrome of a visitor keeps the width of the font.
 */
const LETTER_WIDTHS = '--font-render-hinting=slight';
const chromium = (...args: string[]) => ({
  ...devices['Desktop Chrome'],
  launchOptions: { args: [LETTER_WIDTHS, ...args], ...(chromiumPath ? { executablePath: chromiumPath } : {}) },
});

const baseURL = `http://localhost:${String(CLIENT_PORT)}`;

// Browser tests: the production build of the client in the three browser engines, against the scripted API of
// e2e/fakeApi.ts.
// Not the dev server: its StrictMode double mount sends two start requests per page load.
export default defineConfig({
  forbidOnly: isCi,
  projects: [
    { name: 'chromium', testIgnore: HEAD_SPECS, use: chromium('--disable-3d-apis') },
    { name: 'chromium-head', testMatch: HEAD_SPECS, use: chromium() },
    { name: 'firefox', use: devices['Desktop Firefox'] },
    { name: 'webkit', use: devices['Desktop Safari'] },
  ],
  reporter: isCi ? 'github' : 'list',
  retries: isCi ? 1 : 0,
  testDir: 'e2e',
  use: {
    baseURL,
    // the setting of a visitor who froze the face: a browser without a GPU draws it with the processor, and slowly
    storageState: {
      cookies: [],
      origins: [{ localStorage: [{ name: 'isFaceFrozen', value: 'true' }], origin: baseURL }],
    },
  },
  webServer: {
    command: `vite build --outDir e2e/dist --emptyOutDir && vite preview --outDir e2e/dist --port ${String(CLIENT_PORT)} --strictPort`,
    env: { VITE_API_URL: `http://localhost:${String(FAKE_API_PORT)}` },
    timeout: 120_000,
    url: baseURL,
  },
  // one fake API on a fixed port: one test at a time
  workers: 1,
});
