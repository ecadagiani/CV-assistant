import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const apiPath = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  ssr: {
    resolve: {
      // '#resources/*' resolves to resources.fixtures (see package.json "imports")
      conditions: ['fixtures', 'node', 'development|production'],
    },
  },
  test: {
    env: {
      API_URL: 'http://localhost:3000',
      ENVIRONMENT: 'TEST',
      FRONT_URL: 'http://localhost:3000',
      NODE_APP_PATH: apiPath,
      OPENAI_API_KEY: 'test-key',
      OPENAI_DEFAULT_LARGE_MODEL: 'test-large-model',
      OPENAI_DEFAULT_SLIM_MODEL: 'test-slim-model',
      RESOURCES_DIR: 'resources.fixtures',
    },
    environment: 'node',
    hookTimeout: 120_000, // the first run downloads the MongoDB binary
    include: ['src/**/*.test.ts', 'test/**/*.test.ts'],
    silent: 'passed-only',
    testTimeout: 20_000,
  },
});
