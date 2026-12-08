import babel from '@rolldown/plugin-babel';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import svgr from 'vite-plugin-svgr';
import { defineConfig } from 'vitest/config';

// https://vitejs.dev/config/
export default defineConfig({
  envDir: '../',
  plugins: [svgr(), react(), babel({ presets: [reactCompilerPreset()] })],
  resolve: {
    alias: {
      // the payload types and constants shared with the API: the only code of api/ the client bundles
      contract: fileURLToPath(new URL('../api/src/contract', import.meta.url)),
      src: '/src',
    },
  },
  server: {
    port: 3000,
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
