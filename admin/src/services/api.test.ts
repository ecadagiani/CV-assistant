import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { adminFetch, documentPath } from './api';
import { getSessionStatus, setSessionStatus } from './session';

const deletedSchema = z.strictObject({ deleted: z.number() });

beforeEach(() => {
  setSessionStatus('checking');
});

describe('adminFetch', () => {
  it('should send the body as JSON', async () => {
    const { signal } = new AbortController();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"deleted":1}')));

    await adminFetch('/bans/bulk-delete', deletedSchema, { body: { ids: ['a'] }, method: 'POST', signal });

    expect(fetch).toHaveBeenCalledExactlyOnceWith('/api/admin/bans/bulk-delete', {
      body: '{"ids":["a"]}',
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
      signal,
    });
  });

  it('should give the answer of the API', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"deleted":2}')));

    await expect(adminFetch('/bans/bulk-delete', deletedSchema)).resolves.toStrictEqual({ deleted: 2 });
  });

  it('should give undefined when the answer has no body', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));

    await expect(adminFetch('/session', z.undefined())).resolves.toBeUndefined();
  });

  it('should fail when the answer does not match its schema', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"deleted":"two"}')));

    await expect(adminFetch('/bans/bulk-delete', deletedSchema)).rejects.toThrow(
      '/bans/bulk-delete answered an unexpected shape',
    );
  });

  it('should fail when the answer is not JSON', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html></html>')));

    await expect(adminFetch('/meta', deletedSchema)).rejects.toThrow('/meta answered a body that is not JSON');
  });

  it('should give what is wrong with each field when the API refuses a document', async () => {
    const refusal = '{"error":"Validation failed","fields":{"value":"Required"}}';
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(refusal, { status: 400 })));

    await expect(adminFetch('/bans', deletedSchema, { body: {}, method: 'POST' })).rejects.toMatchObject({
      fields: { value: 'Required' },
      message: 'Validation failed',
      status: 400,
    });
  });

  it('should give the status when an error comes without its reason', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html></html>', { status: 502 })));

    await expect(adminFetch('/bans', deletedSchema)).rejects.toThrow('The admin API answered 502');
  });

  it('should give the delay to wait when the API blocks the login', async () => {
    const blocked = new Response('{"error":"Too many"}', { headers: { 'Retry-After': '840' }, status: 429 });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(blocked));

    await expect(adminFetch('/session', deletedSchema, { method: 'POST' })).rejects.toMatchObject({ retryAfter: 840 });
  });

  it('should fail with the status 0 when the API cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await expect(adminFetch('/meta', deletedSchema)).rejects.toMatchObject({ status: 0 });
  });

  it.each([
    { after: 'signedOut', before: 'checking', method: 'GET', path: '/session' },
    { after: 'expired', before: 'signedIn', method: 'GET', path: '/bans' },
    { after: 'expired', before: 'expired', method: 'GET', path: '/meta' },
    // a wrong password
    { after: 'checking', before: 'checking', method: 'POST', path: '/session' },
    // the sign-out of a session that is already over
    { after: 'signedIn', before: 'signedIn', method: 'DELETE', path: '/session' },
  ] as const)(
    'should leave the session "$after" when $method $path answers 401 while it is "$before"',
    async ({ after, before, method, path }) => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"error":"Unauthorized"}', { status: 401 })));
      setSessionStatus(before);

      await expect(adminFetch(path, deletedSchema, { method })).rejects.toThrow('Unauthorized');

      expect(getSessionStatus()).toBe(after);
    },
  );
});

describe('documentPath', () => {
  it('should encode the id, which comes from the URL', () => {
    expect(documentPath('bans', 'a/b')).toBe('/bans/a%2Fb');
  });
});
