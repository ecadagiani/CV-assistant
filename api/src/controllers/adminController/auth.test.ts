/** The admin of vitest.config.ts, except in the tests that stub the environment, which the module reads when it loads. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { checkCredentials, createSession, destroySession, hasSession, isReadKey } from './auth.ts';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('checkCredentials', () => {
  it('should accept the credentials of the admin', () => {
    expect(checkCredentials('test-admin', 'test-admin-password')).toBe(true);
  });

  it.each([
    { password: 'wrong', username: 'test-admin' },
    { password: 'test-admin-password', username: 'other' },
    { password: '', username: '' },
  ])('should refuse the username "$username" with the password "$password"', ({ password, username }) => {
    expect(checkCredentials(username, password)).toBe(false);
  });

  it.each(['ADMIN_USER', 'ADMIN_PASSWORD'])('should refuse every login when %s is not set', async (variable) => {
    vi.stubEnv(variable, undefined);
    vi.resetModules();
    const auth = await import('./auth.ts');

    expect(auth.checkCredentials('test-admin', 'test-admin-password')).toBe(false);
  });
});

describe('isReadKey', () => {
  it('should accept the key of the environment', () => {
    expect(isReadKey('test-read-key-of-32-characters-or-more')).toBe(true);
  });

  it.each(['', 'wrong', 'test-admin-password'])('should refuse the key "%s"', (key) => {
    expect(isReadKey(key)).toBe(false);
  });

  it.each([
    { key: '', reason: 'empty' },
    { key: '1234567890123456789012345678901', reason: 'of 31 characters' },
  ])('should refuse even the right key when it is $reason', async ({ key }) => {
    vi.stubEnv('ADMIN_READ_KEY', key);
    vi.resetModules();
    const auth = await import('./auth.ts');

    expect(auth.isReadKey(key)).toBe(false);
  });

  it('should accept a key of 32 characters', async () => {
    vi.stubEnv('ADMIN_READ_KEY', '12345678901234567890123456789012');
    vi.resetModules();
    const auth = await import('./auth.ts');

    expect(auth.isReadKey('12345678901234567890123456789012')).toBe(true);
  });

  it('should refuse every key when ADMIN_READ_KEY is not set', async () => {
    vi.stubEnv('ADMIN_READ_KEY', undefined);
    vi.resetModules();
    const auth = await import('./auth.ts');

    expect(auth.isReadKey('undefined')).toBe(false);
  });
});

describe('isReadKeyTooShort', () => {
  it.each([
    { isTooShort: true, key: '1234567890123456789012345678901' },
    { isTooShort: false, key: '12345678901234567890123456789012' },
    { isTooShort: false, key: '' },
    { isTooShort: false, key: undefined },
  ])('should be $isTooShort when ADMIN_READ_KEY is "$key"', async ({ isTooShort, key }) => {
    vi.stubEnv('ADMIN_READ_KEY', key);
    vi.resetModules();
    const auth = await import('./auth.ts');

    expect(auth.isReadKeyTooShort()).toBe(isTooShort);
  });
});

describe('isSessionLoginEnabled', () => {
  it.each([
    { environment: 'PRODUCTION', password: '1234567890123456' },
    { environment: 'TEST', password: 'short' },
  ])('should allow the login in $environment when the password is "$password"', async ({ environment, password }) => {
    vi.stubEnv('ADMIN_PASSWORD', password);
    vi.stubEnv('ENVIRONMENT', environment);
    vi.resetModules();
    const auth = await import('./auth.ts');

    expect(auth.isSessionLoginEnabled()).toBe(true);
  });

  it.each(['123456789012345', undefined])(
    'should refuse the login in production when the password is %s',
    async (password) => {
      vi.stubEnv('ADMIN_PASSWORD', password);
      vi.stubEnv('ENVIRONMENT', 'PRODUCTION');
      vi.resetModules();
      const auth = await import('./auth.ts');

      expect(auth.isSessionLoginEnabled()).toBe(false);
    },
  );
});

describe('hasSession', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2026-12-08T10:00:00Z'), toFake: ['Date'] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('should be true until 12 hours after the login', () => {
    const token = createSession();
    vi.setSystemTime('2026-12-08T21:59:59.999Z');

    expect(hasSession(token)).toBe(true);
  });

  it('should be false when 12 hours have passed since the login', () => {
    const token = createSession();
    vi.setSystemTime('2026-12-08T22:00:00Z');

    expect(hasSession(token)).toBe(false);
  });

  it('should stay true when a new login comes after the end of an older session', () => {
    createSession();
    vi.setSystemTime('2026-12-08T16:00:00Z');
    const token = createSession();
    vi.setSystemTime('2026-12-08T23:00:00Z');

    createSession();

    expect(hasSession(token)).toBe(true);
  });

  it.each([undefined, '', 'unknown'])('should be false when the token is %j', (token) => {
    createSession();

    expect(hasSession(token)).toBe(false);
  });

  it('should be false when the session was destroyed', () => {
    const token = createSession();

    destroySession(token);

    expect(hasSession(token)).toBe(false);
  });

  it('should stay true when another session is destroyed', () => {
    const token = createSession();
    const otherToken = createSession();

    destroySession(otherToken);

    expect(hasSession(token)).toBe(true);
  });
});

describe('createSession', () => {
  it('should give a token of 32 bytes in base64url', () => {
    expect(createSession()).toMatch(/^[\w-]{43}$/);
  });
});
