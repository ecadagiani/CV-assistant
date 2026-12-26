import type { Express, RequestHandler } from 'express';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import express from 'express';
import { once } from 'node:events';
import { afterAll, beforeAll } from 'vitest';

export type HttpResponse = Response;

type Request = (path: string, init?: RequestInit) => Promise<HttpResponse>;

/** The credentials of the admin in vitest.config.ts. */
export const ADMIN_AUTHORIZATION = `Basic ${Buffer.from('test-admin:test-admin-password').toString('base64')}`;

/** Serves an app on a free port while the test file runs, and gives the function that calls it. */
export function useApp(createApp: () => Express): Request {
  let server: Server;

  beforeAll(async () => {
    server = createApp().listen(0, '127.0.0.1');
    await once(server, 'listening');
  });

  afterAll(async () => {
    server.close();
    await once(server, 'close');
  });

  return (path, init) => {
    const { port } = server.address() as AddressInfo;
    return fetch(`http://127.0.0.1:${String(port)}${path}`, init);
  };
}

/** Serves a router as the app does, behind the JSON parser. */
export function useRouter(router: RequestHandler, mountPath = ''): Request {
  const request = useApp(() =>
    express()
      .use(express.json())
      .use(mountPath || '/', router),
  );
  return (path, init) => request(`${mountPath}${path}`, init);
}
