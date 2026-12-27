/** The session routes, called over HTTP. test/integration/admin*.test.ts plays the others against a real database. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useRouter } from '../../../test/helpers/httpServer.ts';
import {
  createSession,
  hasSession,
  isReadKey,
  isReadKeyTooShort,
  isSessionLoginEnabled,
} from '../../controllers/adminController/auth.ts';
import { logError } from '../../utils/logger.ts';
import { attemptAdminLogin } from '../adminAuth.ts';
import { adminRouter } from './index.ts';

vi.mock('../../controllers/adminController/auth.ts', { spy: true });
vi.mock('../adminAuth.ts');

const request = useRouter(adminRouter, '/admin');
const LOGIN = {
  body: '{"username":"test-admin","password":"test-admin-password"}',
  headers: { 'content-type': 'application/json' },
  method: 'POST',
};

beforeEach(() => {
  vi.mocked(attemptAdminLogin).mockResolvedValue({ status: 'accepted' });
});

describe('POST /admin/session', () => {
  it('should send the session cookie when the login is accepted', async () => {
    const response = await request('/session', LOGIN);

    expect(response.headers.getSetCookie()).toStrictEqual([
      expect.stringMatching(
        /^admin_session=[\w-]{43}; Max-Age=43200; Path=\/api\/admin; Expires=[^;]+; HttpOnly; SameSite=Strict$/,
      ),
    ]);
  });

  it('should end the session that the browser held when it logs in again', async () => {
    const token = createSession();

    await request('/session', { ...LOGIN, headers: { ...LOGIN.headers, cookie: `admin_session=${token}` } });

    expect(hasSession(token)).toBe(false);
  });

  it('should check the credentials of the body', async () => {
    await request('/session', LOGIN);

    expect(attemptAdminLogin).toHaveBeenCalledWith(
      '127.0.0.1',
      { password: 'test-admin-password', username: 'test-admin' },
      'session',
    );
  });

  it.each(['{}', '{"username":"test-admin","password":1}', '["test-admin","test-admin-password"]'])(
    'should check no credentials when the body is %s',
    async (body) => {
      await request('/session', { ...LOGIN, body });

      expect(attemptAdminLogin).toHaveBeenCalledWith('127.0.0.1', undefined, 'session');
    },
  );

  it.each([
    { error: 'The username and the password must be strings', outcome: 'missing' as const, status: 400 },
    { error: 'Wrong username or password', outcome: 'refused' as const, status: 401 },
  ])('should answer $status when the credentials are $outcome', async ({ error, outcome, status }) => {
    vi.mocked(attemptAdminLogin).mockResolvedValue({ status: outcome });

    const response = await request('/session', LOGIN);

    expect({ body: await response.json(), status: response.status }).toStrictEqual({ body: { error }, status });
  });

  it('should tell when to try again when the IP is blocked', async () => {
    vi.mocked(attemptAdminLogin).mockResolvedValue({ retryAfter: 900, status: 'blocked' });

    const response = await request('/session', LOGIN);

    expect({ retryAfter: response.headers.get('retry-after'), status: response.status }).toStrictEqual({
      retryAfter: '900',
      status: 429,
    });
  });

  it.each(['refused', 'missing'] as const)('should send no cookie when the credentials are %s', async (status) => {
    vi.mocked(attemptAdminLogin).mockResolvedValue({ status });

    const response = await request('/session', LOGIN);

    expect(response.headers.getSetCookie()).toStrictEqual([]);
  });

  it('should answer 503 when the password of the admin is too short', async () => {
    vi.mocked(isSessionLoginEnabled).mockReturnValue(false);

    const response = await request('/session', LOGIN);

    expect(response.status).toBe(503);
  });

  it('should log why nobody can log in when the password of the admin is too short', async () => {
    vi.mocked(isSessionLoginEnabled).mockReturnValue(false);

    await request('/session', LOGIN);

    expect(logError).toHaveBeenCalledWith(
      {},
      'Admin login disabled, asked from IP 127.0.0.1: ADMIN_PASSWORD must have at least 16 characters in production',
    );
  });

  it('should answer 403 when another site sends the login', async () => {
    const response = await request('/session', {
      ...LOGIN,
      headers: { ...LOGIN.headers, origin: 'https://attacker.example' },
    });

    expect(response.status).toBe(403);
  });
});

describe('GET /admin/session', () => {
  it('should answer 204 when the cookie names a session', async () => {
    const response = await request('/session', { headers: { cookie: `admin_session=${createSession()}` } });

    expect(response.status).toBe(204);
  });

  it.each(['admin_session=unknown', 'theme=dark', ''])('should answer 401 when the cookie is "%s"', async (cookie) => {
    const response = await request('/session', { headers: { cookie } });

    expect({ body: await response.json(), status: response.status }).toStrictEqual({
      body: { error: 'Not logged in' },
      status: 401,
    });
  });

  it('should log the IP, not the key, when a read key is wrong', async () => {
    await request('/session', { headers: { authorization: 'Bearer wrong' } });

    expect(logError).toHaveBeenCalledWith({}, 'Admin read key refused from IP 127.0.0.1');
  });

  it('should log the rule when ADMIN_READ_KEY is too short', async () => {
    vi.mocked(isReadKey).mockReturnValue(false);
    vi.mocked(isReadKeyTooShort).mockReturnValue(true);

    await request('/session', { headers: { authorization: 'Bearer short' } });

    expect(logError).toHaveBeenCalledWith(
      {},
      'Admin read key refused from IP 127.0.0.1: ADMIN_READ_KEY must have at least 32 characters',
    );
  });

  it('should forbid the browser to cache its answer', async () => {
    const response = await request('/session');

    expect(response.headers.get('cache-control')).toBe('no-store');
  });
});

describe('DELETE /admin/session', () => {
  it('should end the session', async () => {
    const token = createSession();

    await request('/session', { headers: { cookie: `admin_session=${token}` }, method: 'DELETE' });

    expect(hasSession(token)).toBe(false);
  });

  it('should clear the cookie', async () => {
    const response = await request('/session', {
      headers: { cookie: `admin_session=${createSession()}` },
      method: 'DELETE',
    });

    expect(response.headers.getSetCookie()).toStrictEqual([
      'admin_session=; Path=/api/admin; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; SameSite=Strict',
    ]);
  });

  it('should answer 401 when there is no session', async () => {
    const response = await request('/session', { method: 'DELETE' });

    expect(response.status).toBe(401);
  });
});
