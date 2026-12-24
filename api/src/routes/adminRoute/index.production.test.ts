import { describe, expect, it, vi } from 'vitest';

import { useRouter } from '../../../test/helpers/httpServer.ts';
import { adminRouter } from './index.ts';

vi.mock(import('../../config.ts'), async (importOriginal) => ({
  ...(await importOriginal()),
  IS_PRODUCTION: true,
}));

const request = useRouter(adminRouter, '/admin');

describe('POST /admin/session', () => {
  it('should keep the session cookie to HTTPS when it runs in production', async () => {
    const response = await request('/session', {
      body: '{"username":"test-admin","password":"test-admin-password"}',
      headers: { 'content-type': 'application/json' },
      method: 'POST',
    });

    expect(response.headers.getSetCookie()).toStrictEqual([expect.stringContaining('; Secure;')]);
  });
});
