import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { AdminApiError, adminFetch } from './api.ts';
import { getSessionStatus, setSessionStatus } from './session.ts';

/** Replaces fetch with one that answers `body` as JSON with `status`. */
function answer(status: number, body?: unknown, headers: Record<string, string> = {}) {
  const fetchMock = vi.fn(() =>
    Promise.resolve(new Response(body === undefined ? null : JSON.stringify(body), { headers, status })),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const okSchema = z.strictObject({ deleted: z.number() });

afterEach(() => {
  vi.unstubAllGlobals();
  setSessionStatus('checking');
});

describe('adminFetch', () => {
  it('calls the admin API with a JSON body and returns the parsed answer', async () => {
    const fetchMock = answer(200, { deleted: 2 });

    await expect(
      adminFetch('/bans/bulk-delete', okSchema, { body: { ids: ['a'] }, method: 'POST' }),
    ).resolves.toStrictEqual({ deleted: 2 });
    expect(fetchMock).toHaveBeenCalledWith('/api/admin/bans/bulk-delete', {
      body: '{"ids":["a"]}',
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
    });
  });

  it('returns undefined for an empty answer', async () => {
    answer(204);

    await expect(adminFetch('/session', z.undefined())).resolves.toBeUndefined();
  });

  it('rejects an answer outside its schema', async () => {
    answer(200, { deleted: 'two' });

    const error: unknown = await adminFetch('/bans/bulk-delete', okSchema).catch((rejection: unknown) => rejection);

    expect(error).toBeInstanceOf(AdminApiError);
    expect((error as AdminApiError).message).toContain('unexpected shape');
  });

  it('rejects an error status with the error body of the API', async () => {
    answer(400, { error: 'Validation failed', fields: { value: 'Required' } });

    await expect(adminFetch('/bans', okSchema, { body: {}, method: 'POST' })).rejects.toMatchObject({
      body: { error: 'Validation failed', fields: { value: 'Required' } },
      status: 400,
    });
  });

  it('expires a signed-in session on a 401 of any request but a write to the session', async () => {
    setSessionStatus('signedIn');
    answer(401, { error: 'Unauthorized' });

    await expect(adminFetch('/bans', okSchema)).rejects.toMatchObject({ status: 401 });
    expect(getSessionStatus()).toBe('expired');

    // a later 401 of a request already in flight keeps the reason
    answer(401, { error: 'Unauthorized' });
    await expect(adminFetch('/meta', okSchema)).rejects.toMatchObject({ status: 401 });
    expect(getSessionStatus()).toBe('expired');
  });

  it('signs the app out on a 401 of the first session check', async () => {
    answer(401, { error: 'Unauthorized' });

    await expect(adminFetch('/session', okSchema)).rejects.toMatchObject({ status: 401 });
    expect(getSessionStatus()).toBe('signedOut');
  });

  it('leaves the session alone on a 401 of the login', async () => {
    answer(401, { error: 'Wrong username or password' });

    await expect(adminFetch('/session', z.undefined(), { body: {}, method: 'POST' })).rejects.toMatchObject({
      status: 401,
    });
    expect(getSessionStatus()).toBe('checking');
  });

  it('leaves a signed-in session alone on a 401 of the logout', async () => {
    setSessionStatus('signedIn');
    answer(401, { error: 'Unauthorized' });

    await expect(adminFetch('/session', z.undefined(), { method: 'DELETE' })).rejects.toMatchObject({ status: 401 });
    expect(getSessionStatus()).toBe('signedIn');
  });

  it('reads the delay of a 429', async () => {
    answer(429, { error: 'Too many failed logins' }, { 'Retry-After': '840' });

    await expect(adminFetch('/session', z.undefined(), { method: 'POST' })).rejects.toMatchObject({
      retryAfter: 840,
      status: 429,
    });
  });

  it('rejects with status 0 when the API cannot be reached', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
    );

    await expect(adminFetch('/meta', okSchema)).rejects.toMatchObject({ status: 0 });
  });
});
