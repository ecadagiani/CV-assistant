import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// the module reads the environment when it loads
beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('config', () => {
  it.each([
    { environment: 'PRODUCTION', isProduction: true },
    { environment: 'DEVELOPMENT', isProduction: false },
    { environment: undefined, isProduction: false },
  ])(
    'should set IS_PRODUCTION to $isProduction when ENVIRONMENT is $environment',
    async ({ environment, isProduction }) => {
      vi.stubEnv('ENVIRONMENT', environment);

      const config = await import('./config.ts');

      expect(config.IS_PRODUCTION).toBe(isProduction);
    },
  );

  it.each([undefined, ''])('should take the default values when the variables are %j', async (value) => {
    vi.stubEnv('EMAIL_ADDRESS', value);
    vi.stubEnv('FRONT_URL', value);
    vi.stubEnv('MAX_DB_SIZE_GB', value);
    vi.stubEnv('RESOURCES_DIR', value);

    const config = await import('./config.ts');

    expect(config).toMatchObject({
      EMAIL_ADDRESS: 'e.cadagiani@gmail.com',
      FRONT_URL: 'https://ecadagiani.fr',
      MAX_DB_SIZE_GB: 10,
      RESOURCES_DIR: 'resources',
    });
  });

  it('should take the values of the environment when it sets them', async () => {
    vi.stubEnv('EMAIL_ADDRESS', 'owner@example.test');
    vi.stubEnv('FRONT_URL', 'https://front.test');
    vi.stubEnv('MAX_DB_SIZE_GB', '2.5');
    vi.stubEnv('RESOURCES_DIR', 'other-resources');

    const config = await import('./config.ts');

    expect(config).toMatchObject({
      EMAIL_ADDRESS: 'owner@example.test',
      FRONT_URL: 'https://front.test',
      MAX_DB_SIZE_GB: 2.5,
      RESOURCES_DIR: 'other-resources',
    });
  });
});
