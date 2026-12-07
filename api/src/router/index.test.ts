/**
 * The routes under /api (src/router/index.js), served by Express and called with fetch: the admin
 * routes ask for the basic auth of ADMIN_USER and ADMIN_PASSWORD. The controllers are mocked.
 */
import { describe, expect, it, vi } from 'vitest';

import { ADMIN_AUTHORIZATION, useRouter } from '../../test/helpers/httpServer.ts';
import { cleanDb } from '../controllers/dbController/cleanDb/index.js';
import { testMail } from '../controllers/emailController/index.js';
import router from './index.js';

vi.mock(import('../controllers/dbController/cleanDb/index.js'), () => ({ cleanDb: vi.fn() }));
vi.mock(import('../controllers/emailController/index.js'), () => ({ testMail: vi.fn() }));
vi.mock('../route/startRoute/index.js', () => ({
  default: (_request: unknown, response: { json: (body: unknown) => void }) => {
    response.json({ route: 'start' });
  },
}));
const request = useRouter(router);
const asAdmin = { headers: { authorization: ADMIN_AUTHORIZATION } };

describe('router', () => {
  it('answers pong on /ping', async () => {
    const response = await request('/ping');

    expect(await response.text()).toBe('pong');
  });

  it('routes POST /start and the /llm routes', async () => {
    expect(await (await request('/start', { method: 'POST' })).json()).toStrictEqual({ route: 'start' });
    // src/route/llmRoute/index.js, tested in its own file: its basic auth answers
    expect((await request('/llm/response')).status).toBe(401);
  });

  it.each([
    ['GET', '/test_mail'],
    ['POST', '/clean_db'],
  ])('refuses %s %s without the admin credentials', async (method, path) => {
    const wrong = `Basic ${Buffer.from('test-admin:wrong').toString('base64')}`;

    expect((await request(path, { method })).status).toBe(401);
    expect((await request(path, { headers: { authorization: wrong }, method })).status).toBe(401);
    expect(testMail).not.toHaveBeenCalled();
    expect(cleanDb).not.toHaveBeenCalled();
  });

  it('sends a test email', async () => {
    const response = await request('/test_mail', asAdmin);

    expect(await response.json()).toStrictEqual({ message: 'success' });
    expect(testMail).toHaveBeenCalledOnce();
  });

  it('answers 500 with the message when the test email fails', async () => {
    vi.mocked(testMail).mockRejectedValueOnce(new Error('SMTP down'));

    const response = await request('/test_mail', asAdmin);

    expect(response.status).toBe(500);
    expect(await response.json()).toStrictEqual({ error: 'SMTP down', message: 'error' });
  });

  it('cleans the database and returns the counts', async () => {
    const counts = {
      dataSizeGB: 1.2,
      deletedConversations: 3,
      deletedLlmLimiter: 4,
      deletedMessages: 5,
      deletedUsers: 6,
    };
    vi.mocked(cleanDb).mockResolvedValueOnce({ ...counts, unexpected: true } as never);

    const response = await request('/clean_db', { ...asAdmin, method: 'POST' });

    expect(await response.json()).toStrictEqual({ ...counts, message: 'success' });
  });

  it('answers 500 with the message when the clean fails', async () => {
    vi.mocked(cleanDb).mockRejectedValueOnce(new Error('Mongo down'));

    const response = await request('/clean_db', { ...asAdmin, method: 'POST' });

    expect(response.status).toBe(500);
    expect(await response.json()).toStrictEqual({ error: 'Mongo down', message: 'error' });
  });
});
