/** Calls the routes of the admin as its pages do: with a JSON body and the cookie of a session. */
import { beforeAll, beforeEach } from 'vitest';

import type { HttpResponse } from '../../helpers/httpServer.ts';

import { rateLimiters } from '../../../src/infra/rateLimiters.ts';
import { adminRouter } from '../../../src/routes/adminRoute/index.ts';
import { useRouter } from '../../helpers/httpServer.ts';

export const ADMIN_LOGIN = { password: 'test-admin-password', username: 'test-admin' };

type AdminRequest = {
  body?: unknown;
  /** The session of the test file by default. Null sends none. */
  cookie?: null | string;
  headers?: Record<string, string>;
  method?: 'DELETE' | 'GET' | 'PATCH' | 'POST';
};

/**
 * Serves the routes of the admin to a test file, and logs in.
 * To call at the top level of the file, after useTestDatabase. The paths start after /api/admin.
 */
export function useAdminApi() {
  const request = useRouter(adminRouter, '/api/admin');
  let sessionCookie = '';

  beforeAll(async () => {
    const response = await login();
    sessionCookie = String(response.headers.getSetCookie()[0]?.split(';')[0]);
  });

  beforeEach(() => {
    rateLimiters.adminLoginPerIp.reset(); // all the tests log in from 127.0.0.1
  });

  function login(body: unknown = ADMIN_LOGIN): Promise<HttpResponse> {
    return call('/session', { body, cookie: null, method: 'POST' });
  }

  function call(
    path: string,
    { body, cookie = sessionCookie, headers, method = 'GET' }: AdminRequest = {},
  ): Promise<HttpResponse> {
    return request(path, {
      ...(body !== undefined && { body: JSON.stringify(body) }),
      headers: {
        ...(body !== undefined && { 'content-type': 'application/json' }),
        ...(cookie !== null && { cookie }),
        ...headers,
      },
      method,
    });
  }

  /** Reads the JSON that a path answers, typed as the test expects it. */
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- the caller names the body it expects
  async function json<Body>(path: string, adminRequest?: AdminRequest): Promise<{ body: Body; status: number }> {
    const response = await call(path, adminRequest);
    return { body: (await response.json()) as Body, status: response.status };
  }

  return { call, json, login };
}
