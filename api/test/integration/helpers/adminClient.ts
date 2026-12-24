/**
 * Calls the admin routes (src/routes/adminRoute) as the admin SPA does: JSON bodies and the session cookie,
 * from 127.0.0.1. Call useAdminApi at the top level of a test file, after useTestDatabase.
 */
import { beforeAll, beforeEach } from 'vitest';

import type { HttpResponse } from '../../helpers/httpServer.ts';

import { rateLimiters } from '../../../src/infra/rateLimiters.ts';
import { adminRouter } from '../../../src/routes/adminRoute/index.ts';
import { useRouter } from '../../helpers/httpServer.ts';

export const ADMIN_LOGIN = { password: 'test-admin-password', username: 'test-admin' };

type AdminInit = {
  body?: unknown;
  /** The session cookie of useAdminApi by default; null sends none. */
  cookie?: null | string;
  headers?: Record<string, string>;
  method?: 'DELETE' | 'GET' | 'PATCH' | 'POST';
};

export type AdminApi = {
  /** Calls a path under /api/admin, logged in unless `cookie` is null. */
  call: (path: string, init?: AdminInit) => Promise<HttpResponse>;
  /** Calls a path and reads its JSON body, typed as the test expects it. */
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- the caller names the body it expects
  json: <Body>(path: string, init?: AdminInit) => Promise<{ body: Body; status: number }>;
  login: (body?: unknown) => Promise<HttpResponse>;
};

/**
 * Serves the admin router for the test file and logs in once. The failed-login limiter is reset before
 * each test: every request comes from 127.0.0.1.
 */
export function useAdminApi(): AdminApi {
  const request = useRouter(adminRouter, '/api/admin');
  let sessionCookie = '';

  const login: AdminApi['login'] = (body = ADMIN_LOGIN) =>
    request('/session', {
      body: JSON.stringify(body),
      headers: { 'content-type': 'application/json' },
      method: 'POST',
    });

  const call: AdminApi['call'] = (path, { body, cookie = sessionCookie, headers = {}, method = 'GET' } = {}) =>
    request(path, {
      ...(body !== undefined && { body: JSON.stringify(body) }),
      headers: {
        ...(body !== undefined && { 'content-type': 'application/json' }),
        ...(cookie !== null && { cookie }),
        ...headers,
      },
      method,
    });

  const json: AdminApi['json'] = async (path, init) => {
    const response = await call(path, init);
    const text = await response.text();
    const body: unknown = text ? JSON.parse(text) : undefined;
    // the shape the test expects: a wrong one fails its assertions
    return { body: body as never, status: response.status };
  };

  beforeAll(async () => {
    rateLimiters.adminLoginPerIp.reset();
    const response = await login();
    sessionCookie = String(response.headers.getSetCookie()[0]?.split(';')[0]);
  });

  beforeEach(() => {
    rateLimiters.adminLoginPerIp.reset();
  });

  return { call, json, login };
}
