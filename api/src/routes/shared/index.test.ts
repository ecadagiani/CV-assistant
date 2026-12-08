/**
 * The basic auth of the admin routes, served by Express and called with fetch from 127.0.0.1: the
 * failed-login limiter is the real one, reset before each test.
 */
import express from 'express';
import { beforeEach, describe, expect, it } from 'vitest';

import { ADMIN_AUTHORIZATION, useRouter } from '../../../test/helpers/httpServer.ts';
import rateLimiters from '../../infra/rateLimiters/index.ts';
import { logError, logInfo } from '../../utils/logger/index.ts';
import { adminAuth, attemptAdminLogin } from './index.ts';

const router = express.Router();
router.get('/guarded', adminAuth(), (_req, res) => {
  res.send('guarded');
});
const request = useRouter(router);

const basic = (credentials: string) => ({
  headers: { authorization: `Basic ${Buffer.from(credentials).toString('base64')}` },
});
const WRONG = basic('test-admin:wrong');

beforeEach(() => {
  rateLimiters.adminLoginPerIp.reset();
});

describe('adminAuth', () => {
  it('lets the admin credentials through', async () => {
    const response = await request('/guarded', { headers: { authorization: ADMIN_AUTHORIZATION } });

    expect(await response.text()).toBe('guarded');
  });

  it('answers 401 with a challenge and counts nothing without credentials', async () => {
    for (let i = 0; i < 6; i++) {
      const response = await request('/guarded');
      expect(response.status).toBe(401);
      expect(response.headers.get('www-authenticate')).toBe('Basic realm="admin"');
    }
    expect((await request('/guarded', { headers: { authorization: ADMIN_AUTHORIZATION } })).status).toBe(200);
  });

  it.each([
    ['another scheme', { headers: { authorization: 'Bearer token' } }],
    ['no colon', basic('test-admin')],
  ])('takes a header with %s as no credentials', async (_case, init) => {
    expect((await request('/guarded', init)).status).toBe(401);
  });

  it('answers 401 to wrong credentials, then 429 with Retry-After at the 6th attempt', async () => {
    for (let i = 0; i < 5; i++) {
      expect((await request('/guarded', WRONG)).status).toBe(401);
    }

    const blocked = await request('/guarded', { headers: { authorization: ADMIN_AUTHORIZATION } });

    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);
  });

  it('forgets the failures of the IP after a success', async () => {
    for (let i = 0; i < 4; i++) {
      await request('/guarded', WRONG);
    }
    await request('/guarded', { headers: { authorization: ADMIN_AUTHORIZATION } });
    for (let i = 0; i < 4; i++) {
      await request('/guarded', WRONG);
    }

    expect((await request('/guarded', { headers: { authorization: ADMIN_AUTHORIZATION } })).status).toBe(200);
  });
});

describe('attemptAdminLogin', () => {
  it('logs each outcome with the IP', async () => {
    const ip = '10.3.0.1';
    await attemptAdminLogin(ip, { password: 'test-admin-password', username: 'test-admin' }, 'session');
    await attemptAdminLogin(ip, { password: 'wrong', username: 'test-admin' }, 'session');

    expect(logInfo).toHaveBeenCalledWith({}, 'Admin login accepted (session) from IP 10.3.0.1');
    expect(logError).toHaveBeenCalledWith({}, 'Admin login refused (session) from IP 10.3.0.1');
  });

  it('logs a blocked attempt with the seconds left, without checking the credentials', async () => {
    const ip = '10.3.0.2';
    for (let i = 0; i < 5; i++) {
      await rateLimiters.adminLoginPerIp.fail(ip);
    }

    const outcome = await attemptAdminLogin(ip, { password: 'test-admin-password', username: 'test-admin' }, 'session');

    expect(outcome).toStrictEqual({ retryAfter: expect.any(Number) as number, status: 'blocked' });
    expect(logError).toHaveBeenCalledWith(
      {},
      expect.stringMatching(/^Admin login blocked \(session\) from IP 10\.3\.0\.2/),
    );
  });
});
