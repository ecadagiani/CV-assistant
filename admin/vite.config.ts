import babel from '@rolldown/plugin-babel';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

// The ports of this checkout, which the root .env holds (the image is built without it)
const { ADMIN_PORT, API_URL } = loadEnv('', fileURLToPath(new URL('..', import.meta.url)), ['ADMIN_PORT', 'API_URL']);

// /api keeps the origin of the page, as in production, so the session cookie needs no CORS. `changeOrigin` stays false,
// which the string shorthand of Vite would not do: the API refuses a write whose Origin differs from its Host.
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
  preview: { proxy: API_PROXY },
  resolve: {
    alias: {
      src: '/src',
    },
  },
  server: { port: Number(ADMIN_PORT ?? 3002), proxy: API_PROXY, strictPort: true },
  test: {
    environment: 'jsdom',
    // unit tests next to the code; the browser tests run with Playwright (e2e/)
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
    setupFiles: ['test/setup.ts'],
    silent: 'passed-only',
  },
});
