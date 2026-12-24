import babel from '@rolldown/plugin-babel';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

// The dev server listens on the port of FRONT_URL in the root .env (set per worktree by `npm run dev_ports`), the URL
// that the API allows through CORS
const { FRONT_URL } = loadEnv('', fileURLToPath(new URL('..', import.meta.url)), 'FRONT_URL');

// https://vitejs.dev/config/
export default defineConfig({
  build: {
    // the first versions with light-dark(): for older ones, Vite would rewrite it with variables that only follow the
    // color-scheme of the root, and the built page would differ from the one of the dev server
    cssTarget: ['chrome123', 'edge123', 'firefox120', 'ios17.5', 'safari17.5'],
  },
  envDir: '../',
  oxc: {
    // the styles of styled-components ship without the comments and the spaces of their source
    plugins: { styledComponents: { displayName: false, minify: true, ssr: false } },
  },
  // @babel/core stays on 7.x: with Babel 8, babel-plugin-react-compiler 1.0.0 silently skips every function that has
  // a default value in its destructured props
  plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
  resolve: {
    alias: {
      src: '/src',
    },
  },
  server: {
    port: Number(new URL(FRONT_URL ?? 'http://localhost:3000').port || 3000),
    strictPort: true,
  },
  test: {
    css: { include: /\.css\?raw$/ }, // a test that reads a stylesheet gets its text; the others are empty in jsdom
    environment: 'jsdom',
    // unit tests next to the code; the integration tests run in a browser with Playwright (e2e/)
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
    setupFiles: ['test/setup.ts'],
    silent: 'passed-only',
  },
});
