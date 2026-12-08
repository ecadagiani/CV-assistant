import babel from '@rolldown/plugin-babel';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// the API that /api is relayed to: same origin as in production, so the session cookie needs no CORS.
// changeOrigin stays false (the string shorthand of Vite sets it to true): the API refuses a write whose Origin
// is not its Host, so the proxy must hand it the Host of the page, as nginx does in production
const API_PROXY = {
  '/api': { changeOrigin: false, target: process.env['ADMIN_API_TARGET'] ?? 'http://localhost:3001' },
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
  server: { port: 3002, proxy: API_PROXY },
  test: {
    environment: 'jsdom',
    // unit tests next to the code; the browser tests run with Playwright (e2e/)
    include: ['src/**/*.test.{ts,tsx}', '.eslint/**/*.test.ts'],
    restoreMocks: true,
    setupFiles: ['test/setup.ts'],
    silent: 'passed-only',
  },
});
