/** The guard, called over HTTP from 127.0.0.1. */
import express from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ADMIN_AUTHORIZATION, useRouter } from '../../test/helpers/httpServer.ts';
import { rateLimiters } from '../infra/rateLimiters.ts';
import { logError, logInfo } from '../utils/logger.ts';
import { attemptAdminLogin, requireBasicAuth } from './adminAuth.ts';

const { adminLoginPerIp } = rateLimiters;
/** The admin of vitest.config.ts. */
const ADMIN = { password: 'test-admin-password', username: 'test-admin' };
/** test-admin:wrong */
const WRONG_AUTHORIZATION = 'Basic dGVzdC1hZG1pbjp3cm9uZw==';

const router = express.Router();
router.get('/guarded', requireBasicAuth, (_req, res) => {
  res.send('guarded');
});
const request = useRouter(router);

beforeEach(() => {
  adminLoginPerIp.reset();
});

describe('requireBasicAuth', () => {
  it('should let the request through when the credentials are right', async () => {
    const response = await request('/guarded', { headers: { authorization: ADMIN_AUTHORIZATION } });

    expect(await response.text()).toBe('guarded');
  });

  it.each([
    ['are wrong', WRONG_AUTHORIZATION],
    ['use another scheme', 'Bearer dGVzdC1hZG1pbjp0ZXN0LWFkbWluLXBhc3N3b3Jk'],
    ['have no colon', 'Basic dGVzdC1hZG1pbg=='],
    ['are empty', 'Basic '],
  ])('should answer 401 when the credentials %s', async (_case, authorization) => {
    const response = await request('/guarded', { headers: { authorization } });

    expect(response.status).toBe(401);
  });

  it('should make the browser ask for the credentials when there are none', async () => {
    const response = await request('/guarded');

    expect(response.headers.get('www-authenticate')).toBe('Basic realm="admin"');
  });

  it('should answer 429 when the IP is blocked, even with the right credentials', async () => {
    vi.spyOn(adminLoginPerIp, 'secondsBlocked').mockResolvedValue(900);

    const response = await request('/guarded', { headers: { authorization: ADMIN_AUTHORIZATION } });

    expect(response.status).toBe(429);
  });

  it('should tell when to try again when the IP is blocked', async () => {
    vi.spyOn(adminLoginPerIp, 'secondsBlocked').mockResolvedValue(900);

    const response = await request('/guarded');

    expect(response.headers.get('retry-after')).toBe('900');
  });
});

describe('attemptAdminLogin', () => {
  it('should count a failure of the IP when the credentials are wrong', async () => {
    const recordFailure = vi.spyOn(adminLoginPerIp, 'recordFailure');

    await attemptAdminLogin('10.3.0.1', { ...ADMIN, password: 'wrong' }, 'session');

    expect(recordFailure).toHaveBeenCalledExactlyOnceWith('10.3.0.1');
  });

  it('should count no failure when there are no credentials', async () => {
    const recordFailure = vi.spyOn(adminLoginPerIp, 'recordFailure');

    await attemptAdminLogin('10.3.0.1', undefined, 'basic auth');

    expect(recordFailure).not.toHaveBeenCalled();
  });

  it('should forget the failures of the IP when the credentials are right', async () => {
    const forgetFailures = vi.spyOn(adminLoginPerIp, 'forgetFailures');

    await attemptAdminLogin('10.3.0.1', ADMIN, 'session');

    expect(forgetFailures).toHaveBeenCalledExactlyOnceWith('10.3.0.1');
  });

  it('should log the IP when it accepts a login', async () => {
    await attemptAdminLogin('10.3.0.1', ADMIN, 'session');

    expect(logInfo).toHaveBeenCalledWith({}, 'Admin login accepted (session) from IP 10.3.0.1');
  });

  it('should log the IP when it refuses a login', async () => {
    await attemptAdminLogin('10.3.0.1', { ...ADMIN, password: 'wrong' }, 'session');

    expect(logError).toHaveBeenCalledWith({}, 'Admin login refused (session) from IP 10.3.0.1');
  });

  it('should log the seconds left when the IP is blocked', async () => {
    vi.spyOn(adminLoginPerIp, 'secondsBlocked').mockResolvedValue(900);

    await attemptAdminLogin('10.3.0.1', ADMIN, 'session');

    expect(logError).toHaveBeenCalledWith({}, 'Admin login blocked (session) from IP 10.3.0.1, for 900 more seconds');
  });
});
