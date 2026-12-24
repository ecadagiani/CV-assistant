import { defineConfig, devices } from '@playwright/test';

import { ADMIN_PORT, FAKE_API_PORT } from './e2e/helpers/ports.ts';

const isCi = Boolean(process.env['CI']);
// a Chromium installed elsewhere than Playwright's cache, e.g. in a sandbox without download access
const chromiumPath = process.env['PLAYWRIGHT_CHROMIUM_PATH'];

// The browser tests open the production build, not the dev server, whose StrictMode sends every request twice. The proxy
// of vite preview relays /api to the fake API of e2e/helpers.
export default defineConfig({
  forbidOnly: isCi,
  reporter: isCi ? 'github' : 'list',
  retries: isCi ? 1 : 0,
  testDir: 'e2e',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${String(ADMIN_PORT)}`,
    ...(chromiumPath ? { launchOptions: { executablePath: chromiumPath } } : {}),
  },
  webServer: {
    command: `vite build --outDir e2e/dist --emptyOutDir && vite preview --outDir e2e/dist --port ${String(ADMIN_PORT)} --strictPort`,
    env: { ADMIN_API_TARGET: `http://localhost:${String(FAKE_API_PORT)}` },
    timeout: 120_000,
    url: `http://localhost:${String(ADMIN_PORT)}/admin/`,
  },
  // one fake API on a fixed port: one test at a time
  workers: 1,
});
