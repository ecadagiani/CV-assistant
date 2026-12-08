/**
 * The session routes of the admin (src/routes/adminRoute/index.ts), served by Express and called with
 * fetch from 127.0.0.1. Credentials and sessions are the real ones; the failed-login limiter is reset
 * before each test.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { HttpResponse } from '../../../test/helpers/httpServer.ts';

import { useRouter } from '../../../test/helpers/httpServer.ts';
import { isSessionLoginEnabled } from '../../controllers/adminController/auth/index.ts';
import rateLimiters from '../../infra/rateLimiters/index.ts';
import { logError } from '../../utils/logger/index.ts';
import adminRouter from './index.ts';

vi.mock(import('../../controllers/adminController/auth/index.ts'), async (importOriginal) => ({
  ...(await importOriginal()),
  isSessionLoginEnabled: vi.fn(() => true),
}));

const request = useRouter(adminRouter, '/admin');
const ADMIN = { password: 'test-admin-password', username: 'test-admin' };

function login(body: unknown, headers: Record<string, string> = {}): Promise<HttpResponse> {
  return request('/session', {
    body: JSON.stringify(body),
    headers: { 'content-type': 'application/json', ...headers },
    method: 'POST',
  });
}

/** The `name=value` of the session cookie that a login response sets. */
async function loginCookie(): Promise<string> {
  const response = await login(ADMIN);
  return String(response.headers.getSetCookie()[0]?.split(';')[0]);
}

beforeEach(() => {
  rateLimiters.adminLoginPerIp.reset();
});

describe('POST /admin/session', () => {
  it('answers 204 with an httpOnly, strict cookie scoped to /api/admin for 12 hours', async () => {
    const response = await login(ADMIN);

    expect(response.status).toBe(204);
    const [cookie] = response.headers.getSetCookie();
    expect(cookie).toMatch(/^admin_session=[\w-]{43}; /);
    expect(cookie).toContain('Max-Age=43200');
    expect(cookie).toContain('Path=/api/admin');
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    // outside production: the dev server and the tests run over HTTP
    expect(cookie).not.toContain('Secure');
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('answers 401 to wrong credentials, then 429 with Retry-After from the 6th attempt', async () => {
    for (let i = 0; i < 5; i++) {
      const refused = await login({ ...ADMIN, password: 'wrong' });
      expect(refused.status).toBe(401);
      expect(await refused.json()).toStrictEqual({ error: 'Wrong username or password' });
    }

    const blocked = await login(ADMIN);

    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);
    expect(blocked.headers.getSetCookie()).toStrictEqual([]);
  });

  it.each([[{}], [{ password: 1, username: 'test-admin' }], [['test-admin', 'test-admin-password']]])(
    'answers 400 to the body %o, without counting a failure',
    async (body) => {
      for (let i = 0; i < 6; i++) expect((await login(body)).status).toBe(400);

      expect((await login(ADMIN)).status).toBe(204);
    },
  );

  it('answers 503 when the session login is disabled, and logs it', async () => {
    vi.mocked(isSessionLoginEnabled).mockReturnValueOnce(false);

    const response = await login(ADMIN);

    expect(response.status).toBe(503);
    expect(await response.json()).toStrictEqual({
      error: 'Login disabled: ADMIN_PASSWORD must have at least 16 characters in production',
    });
    expect(logError).toHaveBeenCalledWith({}, expect.stringContaining('Admin login unavailable from IP'));
  });

  it('refuses with 403 a login from another origin', async () => {
    const response = await login(ADMIN, { origin: 'https://attacker.example' });

    expect(response.status).toBe(403);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it('ends the session the browser held before a new login', async () => {
    const previous = await loginCookie();

    await login(ADMIN, { cookie: previous });

    expect((await request('/session', { headers: { cookie: previous } })).status).toBe(401);
  });
});

describe('GET /admin/session', () => {
  it('answers 204 with a session cookie', async () => {
    const cookie = await loginCookie();

    const response = await request('/session', { headers: { cookie: `theme=dark; ${cookie}` } });

    expect(response.status).toBe(204);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });

  it.each([
    ['no cookie', undefined],
    ['an unknown token', 'admin_session=unknown'],
    ['another cookie', 'theme=dark'],
  ])('answers 401 with %s', async (_case, cookie) => {
    const response = await request('/session', cookie === undefined ? {} : { headers: { cookie } });

    expect(response.status).toBe(401);
    expect(await response.json()).toStrictEqual({ error: 'Not logged in' });
  });
});

describe('DELETE /admin/session', () => {
  it('ends the session and clears the cookie', async () => {
    const cookie = await loginCookie();

    const response = await request('/session', { headers: { cookie }, method: 'DELETE' });

    expect(response.status).toBe(204);
    expect(response.headers.getSetCookie()[0]).toMatch(/^admin_session=; Path=\/api\/admin; Expires=Thu, 01 Jan 1970/);
    expect((await request('/session', { headers: { cookie } })).status).toBe(401);
  });

  it('answers 401 without a session', async () => {
    expect((await request('/session', { method: 'DELETE' })).status).toBe(401);
  });
});
