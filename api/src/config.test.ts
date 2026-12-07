/** The values read from the environment when the module loads, and their defaults. */
import { afterEach, describe, expect, it, vi } from 'vitest';

import type * as ConfigModule from './config.js';

type Config = typeof ConfigModule;

async function loadConfig(env: Record<string, string | undefined>): Promise<Config> {
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  vi.resetModules();
  return import('./config.js');
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('config', () => {
  it('is in production only when ENVIRONMENT is PRODUCTION', async () => {
    expect(await loadConfig({ ENVIRONMENT: 'PRODUCTION' })).toMatchObject({ IS_DEBUG: false, IS_PRODUCTION: true });
    expect(await loadConfig({ ENVIRONMENT: 'DEVELOPMENT' })).toMatchObject({ IS_DEBUG: true, IS_PRODUCTION: false });
    expect(await loadConfig({ ENVIRONMENT: undefined })).toMatchObject({ IS_DEBUG: true, IS_PRODUCTION: false });
  });

  it('falls back to the private submodule, the live front and 10 GB', async () => {
    expect(
      await loadConfig({ FRONT_URL: undefined, MAX_DB_SIZE_GB: undefined, RESOURCES_DIR: undefined }),
    ).toMatchObject({ FRONT_URL: 'https://ecadagiani.fr', MAX_DB_SIZE_GB: 10, RESOURCES_DIR: 'resources' });
  });

  it('reads the environment', async () => {
    expect(
      await loadConfig({
        DB_HOST: 'db.test',
        FRONT_URL: 'https://front.test',
        MAX_DB_SIZE_GB: '2',
        RESOURCES_DIR: 'r',
      }),
    ).toMatchObject({ DB_HOST: 'db.test', FRONT_URL: 'https://front.test', MAX_DB_SIZE_GB: '2', RESOURCES_DIR: 'r' });
  });
});
