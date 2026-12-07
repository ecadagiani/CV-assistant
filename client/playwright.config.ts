import { defineConfig, devices } from '@playwright/test';

import { FAKE_API_PORT } from './e2e/fakeApi.ts';

const CLIENT_PORT = 3100;
const isCi = Boolean(process.env['CI']);
// a Chromium installed elsewhere than Playwright's cache, e.g. in a sandbox without download access
const chromiumPath = process.env['PLAYWRIGHT_CHROMIUM_PATH'];

// Browser tests: the production build of the client in Chromium, against the scripted API of e2e/fakeApi.ts.
// Not the dev server: its StrictMode double mount sends two start requests per page load.
export default defineConfig({
  forbidOnly: isCi,
  reporter: isCi ? 'github' : 'list',
  retries: isCi ? 1 : 0,
  testDir: 'e2e',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${String(CLIENT_PORT)}`,
    ...(chromiumPath ? { launchOptions: { executablePath: chromiumPath } } : {}),
  },
  webServer: {
    command: `vite build --outDir e2e/dist --emptyOutDir && vite preview --outDir e2e/dist --port ${String(CLIENT_PORT)} --strictPort`,
    env: { VITE_API_URL: `http://localhost:${String(FAKE_API_PORT)}` },
    timeout: 120_000,
    url: `http://localhost:${String(CLIENT_PORT)}`,
  },
  // one fake API on a fixed port: one test at a time
  workers: 1,
});
