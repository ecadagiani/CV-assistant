/**
 * The session of the admin (src/routes/adminRoute): login and its per-IP limit, the guard of every route,
 * same-origin writes, and the error middleware.
 */
import mongoose from 'mongoose';
import { describe, expect, it, vi } from 'vitest';

import { getStats } from '../../src/controllers/dbController/stats/index.ts';
import { BanModel } from '../../src/models/ban.ts';
import { ADMIN_LOGIN, useAdminApi } from './helpers/adminClient.ts';
import { useTestDatabase } from './helpers/database.ts';

vi.mock(import('../../src/controllers/dbController/stats/index.ts'), async (importOriginal) => {
  const original = await importOriginal();
  return { ...original, getStats: vi.fn(original.getStats) };
});

useTestDatabase();
const admin = useAdminApi();

const WRONG_LOGIN = { ...ADMIN_LOGIN, password: 'wrong-password' };
const ID = new mongoose.Types.ObjectId().toString();

describe('admin login', () => {
  it('sets the session cookie', async () => {
    const response = await admin.login();

    expect(response.status).toBe(204);
    expect(response.headers.getSetCookie()[0]).toMatch(/^admin_session=[\w-]{43}; /);
  });

  it('answers 401 to a wrong password, then 429 from the 6th failure', async () => {
    for (let i = 0; i < 5; i++) expect((await admin.login(WRONG_LOGIN)).status).toBe(401);

    const blocked = await admin.login(ADMIN_LOGIN);

    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);
  });

  it('forgets the failures of the IP after a successful login', async () => {
    for (let i = 0; i < 4; i++) expect((await admin.login(WRONG_LOGIN)).status).toBe(401);
    expect((await admin.login()).status).toBe(204);

    for (let i = 0; i < 5; i++) expect((await admin.login(WRONG_LOGIN)).status).toBe(401);
  });

  it('answers 400 to a body with another key, without counting a failure', async () => {
    for (let i = 0; i < 6; i++) expect((await admin.login({ ...WRONG_LOGIN, role: 'admin' })).status).toBe(400);

    expect((await admin.login()).status).toBe(204);
  });
});

describe('admin guard', () => {
  it.each([
    ['GET', '/meta'],
    ['GET', '/stats'],
    ['POST', '/knowledges/reindex'],
    ['POST', '/semantic-caches/re-embed'],
    ['GET', `/semantic-caches/${ID}/nearest`],
    ['GET', '/messages'],
    ['GET', `/messages/${ID}`],
    ['POST', '/bans'],
    ['PATCH', `/bans/${ID}`],
    ['DELETE', `/bans/${ID}`],
    ['POST', '/bans/bulk-delete'],
    ['GET', '/unknown-resource'],
  ] as const)('answers 401 to %s %s without the session cookie', async (method, path) => {
    const response = await admin.json(path, { body: method === 'GET' ? undefined : {}, cookie: null, method });

    expect(response).toStrictEqual({ body: { error: 'Not logged in' }, status: 401 });
  });

  it('answers 401 to a cookie that names no session', async () => {
    expect((await admin.call('/meta', { cookie: 'admin_session=forged' })).status).toBe(401);
  });
});

describe('admin writes from another origin', () => {
  const BAN = { reason: 'test', type: 'IP', value: '192.0.2.10' };

  it('refuses with 403 a POST whose Origin is not the host, and writes nothing', async () => {
    const response = await admin.call('/bans', {
      body: BAN,
      headers: { origin: 'https://attacker.example' },
      method: 'POST',
    });

    expect(response.status).toBe(403);
    expect(await BanModel.exists({ value: BAN.value })).toBeNull();
  });

  it('accepts a POST whose Origin is the host, as the dev server of the admin sends it behind its proxy', async () => {
    const probe = await admin.call('/meta');
    const host = new URL(probe.url).host;

    const response = await admin.call('/bans', { body: BAN, headers: { origin: `http://${host}` }, method: 'POST' });

    expect(response.status).toBe(201);
    expect(await BanModel.exists({ value: BAN.value })).not.toBeNull();
  });
});

describe('admin errors', () => {
  it('answers 500 when a handler throws, and keeps serving', async () => {
    vi.mocked(getStats).mockRejectedValueOnce(new Error('Aggregation failed'));

    const failed = await admin.json('/stats');

    expect(failed).toStrictEqual({ body: { error: 'Aggregation failed' }, status: 500 });
    expect((await admin.call('/stats')).status).toBe(200);
  });
});
