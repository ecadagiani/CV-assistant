/** The session of the admin: how it opens, what is refused without it, and the writes that another site sends. */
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
const ID = '64b000000000000000000001';

/** Logs in several times in a row, and gives the status of each answer. */
async function logInTimes(count: number, login: unknown): Promise<number[]> {
  const statuses: number[] = [];
  while (statuses.length < count) statuses.push((await admin.login(login)).status);
  return statuses;
}

describe('the admin login', () => {
  it('should open a session, whose token is in a cookie', async () => {
    const response = await admin.login();

    expect(response.status).toBe(204);
    expect(response.headers.getSetCookie()[0]).toMatch(/^admin_session=[\w-]{43}; /);
  });

  it('should be blocked, even with the right password, when 5 logins failed from the same IP', async () => {
    const failed = await logInTimes(5, WRONG_LOGIN);

    const blocked = await admin.login(ADMIN_LOGIN);

    expect(failed).toStrictEqual([401, 401, 401, 401, 401]);
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);
  });

  it('should forget the failures of the IP when it succeeds', async () => {
    const failedBefore = await logInTimes(4, WRONG_LOGIN);
    const accepted = await admin.login();
    const failedAfter = await logInTimes(5, WRONG_LOGIN);

    expect(failedBefore).toStrictEqual([401, 401, 401, 401]);
    expect(accepted.status).toBe(204);
    expect(failedAfter).toStrictEqual([401, 401, 401, 401, 401]);
  });

  it('should be refused, but not count as a failure, when its body holds another key', async () => {
    const refused = await logInTimes(6, { ...WRONG_LOGIN, role: 'admin' });
    const accepted = await admin.login();

    expect(refused).toStrictEqual([400, 400, 400, 400, 400, 400]);
    expect(accepted.status).toBe(204);
  });
});

describe('a request without a session', () => {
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
  ] as const)('should be refused by every route: %s %s', async (method, path) => {
    const response = await admin.json(path, { body: method === 'GET' ? undefined : {}, cookie: null, method });

    expect(response).toStrictEqual({ body: { error: 'Not logged in' }, status: 401 });
  });

  it('should be refused when its cookie names no session', async () => {
    const { status } = await admin.call('/meta', { cookie: 'admin_session=forged' });

    expect(status).toBe(401);
  });
});

describe('a write from a page', () => {
  const BAN = { reason: 'test', type: 'IP', value: '192.0.2.10' };

  it('should be refused, and write nothing, when the page is on another site', async () => {
    const headers = { origin: 'https://attacker.example' };

    const { status } = await admin.call('/bans', { body: BAN, headers, method: 'POST' });

    expect(status).toBe(403);
    expect(await BanModel.exists({ value: BAN.value })).toBeNull();
  });

  it('should be accepted when the page is on the host of the API, as behind the proxy of the dev server', async () => {
    const { url } = await admin.call('/meta');
    const headers = { origin: new URL(url).origin };

    const { status } = await admin.call('/bans', { body: BAN, headers, method: 'POST' });

    expect(status).toBe(201);
    expect(await BanModel.exists({ value: BAN.value })).not.toBeNull();
  });
});

describe('a route of the admin', () => {
  it('should answer 500 when it throws, and work again after', async () => {
    vi.mocked(getStats).mockRejectedValueOnce(new Error('Aggregation failed'));

    const failed = await admin.json('/stats');
    const next = await admin.call('/stats');

    expect(failed).toStrictEqual({ body: { error: 'Aggregation failed' }, status: 500 });
    expect(next.status).toBe(200);
  });
});
