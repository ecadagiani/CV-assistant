import { defineConfig, devices } from '@playwright/test';

import { CLIENT_PORT, portsOf, WORKER_COUNT } from './e2e/helpers/ports.ts';

const isCi = Boolean(process.env['CI']);
// a Chromium installed elsewhere than Playwright's cache, e.g. in a sandbox without download access
const chromiumPath = process.env['PLAYWRIGHT_CHROMIUM_PATH'];

/**
 * On Linux, the Chromium of the tests fits each letter to whole pixels unless told otherwise, 8 px wide instead of 7.5,
 * and every line grows by 7 %. With the usual settings of Linux, the Chrome of a visitor keeps the width of the font.
 */
const LETTER_WIDTHS = '--font-render-hinting=slight';

const urlOf = (port: number) => `http://localhost:${String(port)}`;
const baseURL = urlOf(CLIENT_PORT);

// Browser tests: the production build of the client in the three browser engines, against the scripted API of
// e2e/helpers/fakeApi.ts.
// Not the dev server: its StrictMode double mount sends two start requests per page load.
export default defineConfig({
  forbidOnly: isCi,
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: { args: [LETTER_WIDTHS], ...(chromiumPath ? { executablePath: chromiumPath } : {}) },
      },
    },
    { name: 'firefox', use: devices['Desktop Firefox'] },
    { name: 'webkit', use: devices['Desktop Safari'] },
  ],
  reporter: isCi ? 'github' : 'list',
  retries: isCi ? 1 : 0,
  testDir: 'e2e',
  // they draw the head in 3D, too slow without a graphics card: `npm run test_head` plays them on a computer
  testIgnore: isCi ? '**/head*.spec.ts' : [],
  use: {
    baseURL,
    // the setting of a visitor who froze the face: a browser without a GPU draws it with the processor, and slowly
    storageState: {
      cookies: [],
      origins: [{ localStorage: [{ name: 'isFaceFrozen', value: 'true' }], origin: baseURL }],
    },
  },
  // a build for each worker: the address of the API is written in it
  webServer: Array.from({ length: WORKER_COUNT }, (_worker, index) => {
    const { api, client } = portsOf(index);
    const outDir = `e2e/dist/${String(index)}`;
    return {
      command: `vite build --outDir ${outDir} --emptyOutDir && vite preview --outDir ${outDir} --port ${String(client)} --strictPort --bypass-lock`,
      env: { VITE_API_URL: urlOf(api) },
      timeout: 120_000,
      url: urlOf(client),
    };
  }),
  workers: WORKER_COUNT,
});
