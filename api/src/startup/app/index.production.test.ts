/** The app behind the proxy of production, with a fake route. */
import type { RequestHandler } from 'express';

import { expect, it, vi } from 'vitest';

import { useApp } from '../../../test/helpers/httpServer.ts';
import createApp from './index.ts';

vi.mock(import('../../config/index.ts'), async (importOriginal) => ({
  ...(await importOriginal()),
  IS_PRODUCTION: true,
}));
vi.mock('../../routes/index.ts', () => {
  const router: RequestHandler = ({ ip }, res) => {
    res.json({ ip });
  };
  return { default: router };
});

const request = useApp(createApp);

it('takes the address of the visitor from the proxy, for the bans and the limits', async () => {
  const response = await request('/api/ping', { headers: { 'X-Forwarded-For': '203.0.113.7' } });

  expect(await response.json()).toStrictEqual({ ip: '203.0.113.7' });
});
