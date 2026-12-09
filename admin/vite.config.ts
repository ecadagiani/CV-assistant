import babel from '@rolldown/plugin-babel';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

// ADMIN_PORT and API_URL of the root .env (set per worktree by `npm run dev_ports`) or of the environment: the dev
// server port, and the API of this checkout. Neither exists in the image build, which has no root .env.
const { ADMIN_PORT, API_URL } = loadEnv('', fileURLToPath(new URL('..', import.meta.url)), ['ADMIN_PORT', 'API_URL']);

// the API that /api is relayed to: same origin as in production, so the session cookie needs no CORS. The browser
// tests set ADMIN_API_TARGET to their fake API.
// changeOrigin stays false (the string shorthand of Vite sets it to true): the API refuses a write whose Origin
// is not its Host, so the proxy must hand it the Host of the page, as nginx does in production
const API_PROXY = {
  '/api': { changeOrigin: false, target: process.env['ADMIN_API_TARGET'] ?? API_URL ?? 'http://localhost:3001' },
};

// https://vitejs.dev/config/
export default defineConfig({
  // served by Express under /admin/ in production
  base: '/admin/',
  // one chunk of about 850 kB: the admin has a single user, so splitting it would buy nothing
  build: { chunkSizeWarningLimit: 1000 },
  // @babel/core stays on 7.x: with Babel 8, babel-plugin-react-compiler 1.0.0 silently skips every function that has
  // a default value in its destructured props
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
  // the fake API of the Playwright tests sits behind the proxy of vite preview
  preview: { proxy: API_PROXY },
  resolve: {
    alias: {
      // the request and response types shared with the API: the only code of api/ the admin bundles
      contract: fileURLToPath(new URL('../api/src/contract', import.meta.url)),
      src: '/src',
    },
  },
  server: { port: Number(ADMIN_PORT ?? 3002), proxy: API_PROXY, strictPort: true },
  test: {
    environment: 'jsdom',
    // unit tests next to the code; the browser tests run with Playwright (e2e/)
    include: ['src/**/*.test.{ts,tsx}', '.eslint/**/*.test.ts'],
    restoreMocks: true,
    setupFiles: ['test/setup.ts'],
    silent: 'passed-only',
  },
});
