import babel from '@rolldown/plugin-babel';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import svgr from 'vite-plugin-svgr';
import { defineConfig } from 'vitest/config';

// The dev server listens on the port of FRONT_URL in the root .env (set per worktree by `npm run dev_ports`), the URL
// that the API allows through CORS
const { FRONT_URL } = loadEnv('', fileURLToPath(new URL('..', import.meta.url)), 'FRONT_URL');

// https://vitejs.dev/config/
export default defineConfig({
  envDir: '../',
  // @babel/core stays on 7.x: with Babel 8, babel-plugin-react-compiler 1.0.0 silently skips every function that has
  // a default value in its destructured props
  plugins: [svgr(), react(), babel({ presets: [reactCompilerPreset()] })],
  resolve: {
    alias: {
      // the payload types and constants shared with the API: the only code of api/ the client bundles
      contract: fileURLToPath(new URL('../api/src/contract', import.meta.url)),
      src: '/src',
    },
  },
  server: {
    port: Number(new URL(FRONT_URL ?? 'http://localhost:3000').port || 3000),
    strictPort: true,
  },
  test: {
    environment: 'jsdom',
    // unit tests next to the code; the integration tests run in a browser with Playwright (e2e/)
    include: ['src/**/*.test.{ts,tsx}', '.eslint/**/*.test.ts'],
    restoreMocks: true,
    setupFiles: ['test/setup.ts'],
    silent: 'passed-only',
  },
});
