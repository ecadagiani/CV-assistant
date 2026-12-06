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
    include: ['src/**/*.test.ts', 'test/**/*.test.ts'],
    environment: 'node',
    silent: 'passed-only',
    testTimeout: 20_000,
    hookTimeout: 120_000, // the first run downloads the MongoDB binary
    env: {
      ENVIRONMENT: 'TEST',
      NODE_APP_PATH: apiPath,
      RESOURCES_DIR: 'resources.fixtures',
      API_URL: 'http://localhost:3000',
      FRONT_URL: 'http://localhost:3000',
      OPENAI_API_KEY: 'test-key',
      OPENAI_DEFAULT_SLIM_MODEL: 'test-slim-model',
      OPENAI_DEFAULT_LARGE_MODEL: 'test-large-model',
    },
  },
});
