/** The app behind the proxy of production, with a fake route. */
import type { Request, Response } from 'express';

import { describe, expect, it, vi } from 'vitest';

import { useApp } from '../../test/helpers/httpServer.ts';
import { createApp } from './app.ts';

vi.mock('../config.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  IS_PRODUCTION: true,
}));
vi.mock('../routes/index.ts', () => ({
  apiRouter: ({ ip }: Request, res: Response) => {
    res.json({ ip });
  },
}));

const request = useApp(createApp);

describe('createApp', () => {
  // the bans and the limits count by address
  it('should take the address of the visitor from the proxy when it runs in production', async () => {
    const response = await request('/api/ping', { headers: { 'X-Forwarded-For': '203.0.113.7' } });

    expect(await response.json()).toStrictEqual({ ip: '203.0.113.7' });
  });
});
