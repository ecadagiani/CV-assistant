/** The routes under /api, called over HTTP with their controllers mocked. */
import type { Request, Response } from 'express';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ADMIN_AUTHORIZATION, useRouter } from '../../test/helpers/httpServer.ts';
import { cleanDb } from '../controllers/dbController/cleanDb/index.ts';
import { sendTestEmail } from '../controllers/emailController/index.ts';
import { rateLimiters } from '../infra/rateLimiters.ts';
import { apiRouter } from './index.ts';

vi.mock(import('../controllers/dbController/cleanDb/index.ts'), () => ({ cleanDb: vi.fn() }));
vi.mock(import('../controllers/emailController/index.ts'), () => ({ sendTestEmail: vi.fn() }));
vi.mock('./startRoute/index.ts', () => ({
  startRoute: (_req: Request, res: Response) => {
    res.send('started');
  },
}));

const request = useRouter(apiRouter);
const asAdmin = { headers: { authorization: ADMIN_AUTHORIZATION } };

beforeEach(() => {
  rateLimiters.adminLoginPerIp.reset();
});

describe('apiRouter', () => {
  it('should answer pong when it is pinged', async () => {
    const response = await request('/ping');

    expect(await response.text()).toBe('pong');
  });

  it('should open a conversation when the site starts', async () => {
    const response = await request('/start', { method: 'POST' });

    expect(await response.text()).toBe('started');
  });

  it.each([
    ['GET', '/test_mail'],
    ['POST', '/clean_db'],
    ['GET', '/llm/response'],
    ['GET', '/admin/session'],
  ])('should answer 401 to %s %s when the admin is not logged in', async (method, path) => {
    const response = await request(path, { method });

    expect(response.status).toBe(401);
  });

  it('should send the test email when the admin asks for it', async () => {
    await request('/test_mail', asAdmin);

    expect(sendTestEmail).toHaveBeenCalledOnce();
  });

  it('should answer a success when the test email is sent', async () => {
    const response = await request('/test_mail', asAdmin);

    expect(await response.json()).toStrictEqual({ message: 'success' });
  });

  it('should answer what was deleted when the database is cleaned', async () => {
    vi.mocked(cleanDb).mockResolvedValue({
      dataSizeGB: 1.2,
      deletedConversations: 3,
      deletedLlmLimiter: 4,
      deletedMessages: 5,
      deletedUsers: 6,
      removedDanglingCacheMessageIds: 9,
      removedDanglingConversationIds: 7,
      removedDanglingMessageIds: 8,
    });

    const response = await request('/clean_db', { ...asAdmin, method: 'POST' });

    expect(await response.json()).toStrictEqual({
      dataSizeGB: 1.2,
      deletedConversations: 3,
      deletedLlmLimiter: 4,
      deletedMessages: 5,
      deletedUsers: 6,
      message: 'success',
      removedDanglingCacheMessageIds: 9,
      removedDanglingConversationIds: 7,
      removedDanglingMessageIds: 8,
    });
  });

  it('should answer 500 when a route fails', async () => {
    vi.mocked(sendTestEmail).mockRejectedValue(new Error('SMTP down'));

    const response = await request('/test_mail', asAdmin);

    expect(response.status).toBe(500);
  });

  it('should tell why when a route fails', async () => {
    vi.mocked(cleanDb).mockRejectedValue(new Error('Mongo down'));

    const response = await request('/clean_db', { ...asAdmin, method: 'POST' });

    expect(await response.json()).toStrictEqual({ error: 'Mongo down', message: 'error' });
  });
});
