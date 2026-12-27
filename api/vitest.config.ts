import { defineConfig } from 'vitest/config';

export default defineConfig({
  ssr: {
    resolve: {
      // `fixtures` makes `#resources/*` name resources.fixtures (`imports` of package.json), as RESOURCES_DIR does below
      // for the files read at runtime. The two others are the defaults of Vite, which `conditions` replaces.
      conditions: ['fixtures', 'node', 'development|production'],
    },
  },
  test: {
    // the tests give the same result whatever the shell of the developer exports
    env: {
      ADMIN_PASSWORD: 'test-admin-password',
      ADMIN_READ_KEY: 'test-read-key-of-32-characters-or-more',
      ADMIN_USER: 'test-admin',
      ANTHROPIC_API_KEY: 'test-key',
      ANTHROPIC_BASE_URL: 'http://127.0.0.1:9', // no test reaches a provider: nothing answers on this port
      API_URL: 'http://localhost:3000',
      DIALOGFLOW_ENVIRONMENT_ID: 'test-environment',
      DIALOGFLOW_PROJECT_ID: 'test-project',
      ENVIRONMENT: 'TEST',
      FRONT_URL: 'http://localhost:3000',
      MAX_DB_SIZE_GB: '10',
      OPENAI_API_KEY: 'test-key',
      OPENAI_BASE_URL: 'http://127.0.0.1:9',
      OPENROUTER_API_KEY: 'test-key',
      RESOURCES_DIR: 'resources.fixtures',
    },
    environment: 'node',
    // before each test, a mock forgets its calls and its values: vi.fn(impl) is impl again
    mockReset: true,
    projects: [
      {
        extends: true,
        test: {
          include: ['src/**/*.test.ts'],
          name: 'unit',
          setupFiles: ['test/unit/setup.ts'],
        },
      },
      {
        extends: true,
        test: {
          hookTimeout: 120_000, // the first run downloads MongoDB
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
