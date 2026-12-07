import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const apiPath = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  ssr: {
    resolve: {
      // '#resources/*' resolves to resources.fixtures (see package.json "imports").
      // 'development|production' is Vite's OR syntax: it keeps Vite's own mode condition, which
      // setting `conditions` would otherwise replace. Set it together with RESOURCES_DIR below,
      // see resources.fixtures/README.md.
      conditions: ['fixtures', 'node', 'development|production'],
    },
  },
  test: {
    env: {
      // basic auth of the admin routes (src/routes/index.js, src/routes/llmRoute/index.js)
      ADMIN_PASSWORD: 'test-admin-password',
      ADMIN_USER: 'test-admin',
      ANTHROPIC_API_KEY: 'test-key',
      API_URL: 'http://localhost:3000',
      // pinned so that a shell exporting the real values does not change the tests
      DIALOGFLOW_ENVIRONMENT_ID: 'test-environment',
      DIALOGFLOW_PROJECT_ID: 'test-project',
      ENVIRONMENT: 'TEST',
      FRONT_URL: 'http://localhost:3000',
      MAX_DB_SIZE_GB: '10', // read by cleanDb
      NODE_APP_PATH: apiPath,
      OPENAI_API_KEY: 'test-key',
      OPENAI_DEFAULT_LARGE_MODEL: 'test-large-model',
      OPENAI_DEFAULT_SLIM_MODEL: 'test-slim-model',
      OPENROUTER_API_KEY: 'test-key',
      // files read at runtime come from the fixtures too: see resources.fixtures/README.md
      RESOURCES_DIR: 'resources.fixtures',
    },
    environment: 'node',
    // after each test: queued mock values are dropped and every vi.fn(impl) returns to impl
    mockReset: true,
    projects: [
      {
        extends: true,
        test: {
          // next to the code, nothing external: settings and logger mocked in setup.ts, the rest in the test file
          include: ['src/**/*.test.ts'],
          name: 'unit',
          setupFiles: ['test/unit/setup.ts'],
        },
      },
      {
        extends: true,
        test: {
          hookTimeout: 120_000, // the first run downloads the MongoDB binary
          // MongoDB in memory, external services faked once for all files in setup.ts
          include: ['test/**/*.test.ts'],
          name: 'integration',
          setupFiles: ['test/integration/setup.ts'],
        },
      },
    ],
    restoreMocks: true,
    silent: 'passed-only',
    testTimeout: 20_000,
  },
});
