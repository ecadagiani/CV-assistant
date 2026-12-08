import { defineConfig, devices } from '@playwright/test';

const ADMIN_PORT = 3200;
const isCi = Boolean(process.env['CI']);
// a Chromium installed elsewhere than Playwright's cache, e.g. in a sandbox without download access
const chromiumPath = process.env['PLAYWRIGHT_CHROMIUM_PATH'];

// Browser tests: the production build of the admin in Chromium, served by vite preview under /admin/.
// Not the dev server: its StrictMode double mount sends every request twice.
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
    timeout: 120_000,
    url: `http://localhost:${String(ADMIN_PORT)}/admin/`,
  },
});
