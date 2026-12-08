import babel from '@rolldown/plugin-babel';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// the API that /api is relayed to: same origin as in production, so the session cookie needs no CORS
const API_TARGET = process.env['ADMIN_API_TARGET'] ?? 'http://localhost:3001';

// https://vitejs.dev/config/
export default defineConfig({
  // served by Express under /admin/ in production
  base: '/admin/',
  // @babel/core stays on 7.x: with Babel 8, babel-plugin-react-compiler 1.0.0 silently skips every function that has
  // a default value in its destructured props
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
  // the fake API of the Playwright tests sits behind the proxy of vite preview
  preview: { proxy: { '/api': API_TARGET } },
  resolve: {
    alias: {
      // the request and response types shared with the API: the only code of api/ the admin bundles
      contract: fileURLToPath(new URL('../api/src/contract', import.meta.url)),
      src: '/src',
    },
  },
  server: { port: 3002, proxy: { '/api': API_TARGET } },
  test: {
    environment: 'jsdom',
    // unit tests next to the code; the browser tests run with Playwright (e2e/)
    include: ['src/**/*.test.{ts,tsx}', '.eslint/**/*.test.ts'],
    restoreMocks: true,
    setupFiles: ['test/setup.ts'],
    silent: 'passed-only',
  },
});
