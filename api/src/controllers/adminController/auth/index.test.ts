/**
 * The admin credentials and the in-memory sessions. ADMIN_USER and ADMIN_PASSWORD come from
 * vitest.config.ts; the tests that need other values stub the environment and import the module again,
 * since the config reads it once at import.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

import type * as AuthModule from './index.ts';

import { checkCredentials, createSession, destroySession, hasSession, SESSION_DURATION_MS } from './index.ts';

async function importWithEnv(env: Record<string, string | undefined>): Promise<typeof AuthModule> {
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  vi.resetModules();
  return import('./index.ts');
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe('checkCredentials', () => {
  it('accepts ADMIN_USER with ADMIN_PASSWORD only', () => {
    expect(checkCredentials('test-admin', 'test-admin-password')).toBe(true);
    expect(checkCredentials('test-admin', 'wrong')).toBe(false);
    expect(checkCredentials('other', 'test-admin-password')).toBe(false);
    expect(checkCredentials('', '')).toBe(false);
  });

  it.each([
    ['ADMIN_USER', { ADMIN_USER: undefined }],
    ['ADMIN_PASSWORD', { ADMIN_PASSWORD: undefined }],
  ])('refuses everything when %s is unset', async (_name, env) => {
    const auth = await importWithEnv(env);

    expect(auth.checkCredentials('test-admin', 'test-admin-password')).toBe(false);
    expect(auth.checkCredentials('undefined', 'undefined')).toBe(false);
  });
});

describe('isSessionLoginEnabled', () => {
  it('is enabled outside production, whatever the password length', async () => {
    const auth = await importWithEnv({ ADMIN_PASSWORD: 'short', ENVIRONMENT: 'TEST' });

    expect(auth.isSessionLoginEnabled()).toBe(true);
  });

  it('is disabled in production with a password of fewer than 16 characters', async () => {
    const auth = await importWithEnv({ ADMIN_PASSWORD: '123456789012345', ENVIRONMENT: 'PRODUCTION' });

    expect(auth.isSessionLoginEnabled()).toBe(false);
  });

  it('is disabled in production without a password', async () => {
    const auth = await importWithEnv({ ADMIN_PASSWORD: undefined, ENVIRONMENT: 'PRODUCTION' });

    expect(auth.isSessionLoginEnabled()).toBe(false);
  });

  it('is enabled in production with a password of 16 characters', async () => {
    const auth = await importWithEnv({ ADMIN_PASSWORD: '1234567890123456', ENVIRONMENT: 'PRODUCTION' });

    expect(auth.isSessionLoginEnabled()).toBe(true);
  });
});

describe('sessions', () => {
  it('creates a distinct base64url token of 32 bytes per login', () => {
    const first = createSession();
    const second = createSession();

    expect(first).toMatch(/^[\w-]{43}$/);
    expect(second).not.toBe(first);
    expect(hasSession(first)).toBe(true);
    expect(hasSession(second)).toBe(true);
  });

  it('knows no session for a missing or unknown token', () => {
    expect(hasSession(undefined)).toBe(false);
    expect(hasSession('')).toBe(false);
    expect(hasSession('unknown-token')).toBe(false);
  });

  it('ends a session on logout, and ignores a logout without session', () => {
    const token = createSession();

    destroySession(token);
    destroySession(undefined);
    destroySession('unknown-token');

    expect(hasSession(token)).toBe(false);
  });

  it('expires a session 12 hours after its login', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 8, 10, 0), toFake: ['Date'] });
    const token = createSession();

    vi.setSystemTime(Date.now() + SESSION_DURATION_MS - 1);
    expect(hasSession(token)).toBe(true);

    vi.setSystemTime(Date.now() + 1);
    expect(hasSession(token)).toBe(false);
  });

  it('keeps the other sessions when a login purges the expired ones', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 8, 10, 0), toFake: ['Date'] });
    const expired = createSession();
    vi.setSystemTime(Date.now() + SESSION_DURATION_MS / 2);
    const recent = createSession();

    vi.setSystemTime(Date.now() + SESSION_DURATION_MS / 2);
    const latest = createSession();

    expect(hasSession(expired)).toBe(false);
    expect(hasSession(recent)).toBe(true);
    expect(hasSession(latest)).toBe(true);
  });
});
