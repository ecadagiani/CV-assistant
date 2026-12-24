/**
 * An Express app on a free port, called with fetch, without adding a request library: one router behind
 * express.json(), or the whole app.
 */
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { createRequire } from 'node:module';
import { afterAll, beforeAll } from 'vitest';

// express has no types in this project: the few calls used here, typed by hand
type ExpressApp = {
  listen(port: number, host: string, callback: () => void): Server;
  use(...handlers: unknown[]): void;
};
const express = createRequire(import.meta.url)('express') as { (): ExpressApp; json(): unknown };

// global and unflagged since Node.js 18, marked stable in 21: the tests run on the Node.js of CI
// eslint-disable-next-line n/no-unsupported-features/node-builtins -- see above
const httpFetch = fetch;
export type HttpResponse = Awaited<ReturnType<typeof httpFetch>>;
type HttpInit = Parameters<typeof httpFetch>[1];

/** Credentials of the admin routes, set in vitest.config.ts. */
export const ADMIN_AUTHORIZATION = `Basic ${Buffer.from('test-admin:test-admin-password').toString('base64')}`;

type Request = (path: string, init?: HttpInit) => Promise<HttpResponse>;

/** Serves the app for the test file. Returns a function that requests a path of it. */
export function useApp(createApp: () => ExpressApp): Request {
  let server: Server | undefined;
  let baseUrl = '';

  beforeAll(async () => {
    await new Promise<void>((resolve) => {
      server = createApp().listen(0, '127.0.0.1', resolve);
    });
    baseUrl = `http://127.0.0.1:${String((server?.address() as AddressInfo).port)}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server?.close((error) => {
        if (error) reject(error);
        else resolve();
      });
    });
  });

  return (path, init) => httpFetch(`${baseUrl}${path}`, init);
}

/** Serves the router at mountPath for the test file. Returns a function that requests a path of it. */
export function useRouter(router: unknown, mountPath = ''): Request {
  const request = useApp(() => {
    const app = express();
    app.use(express.json());
    app.use(mountPath || '/', router);
    return app;
  });

  return (path, init) => request(`${mountPath}${path}`, init);
}
