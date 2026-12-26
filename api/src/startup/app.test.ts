/** What the app adds to every answer. The routes are fake, and the files are those of a temporary folder. */
/* eslint-disable security/detect-non-literal-fs-filename -- the paths are written here */
import type { Request, Response } from 'express';

import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import apiManifest from '../../package.json' with { type: 'json' };
import { useApp } from '../../test/helpers/httpServer.ts';
import { createApp } from './app.ts';

vi.mock('../routes/index.ts', () => ({
  apiRouter: ({ body, ip }: Request, res: Response) => {
    res.json({ body: body as unknown, ip });
  },
}));

const FILES = [
  'admin-build/index.html',
  'client-build/assets/letters.woff2',
  'client-build/index.html',
  'resources.fixtures/documents/robot.pdf',
  'resources.fixtures/images/robot.png',
];

// the app serves the files of the folder it starts in
const startFolder = process.cwd();
const folder = mkdtempSync(path.join(tmpdir(), 'app-'));

beforeAll(() => {
  for (const file of FILES) {
    mkdirSync(path.join(folder, path.dirname(file)), { recursive: true });
    writeFileSync(path.join(folder, file), 'content');
  }
  process.chdir(folder);
});

afterAll(() => {
  process.chdir(startFolder);
  rmSync(folder, { recursive: true });
});

const request = useApp(createApp);
const fromSite = { headers: { Origin: 'http://localhost:3000' } };
const fromAnotherSite = { headers: { Origin: 'https://example.com' } };

describe('createApp', () => {
  it.each(['/', '/assets/letters.woff2', '/admin/'])('should serve %s', async (file) => {
    const response = await request(file);

    expect(await response.text()).toBe('content');
  });

  // a browser that sees `Vary: Origin` downloads the file once for each value of that header
  it.each(['/', '/assets/letters.woff2', '/admin/'])('should answer %s the same to every origin', async (file) => {
    const response = await request(file, fromSite);

    expect(response.headers.get('Vary')).toBeNull();
  });

  it.each(['/api/ping', '/documents/robot.pdf', '/images/robot.png'])(
    'should let the site read %s when it runs on another port',
    async (file) => {
      const response = await request(file, fromSite);

      expect([response.status, response.headers.get('Access-Control-Allow-Origin')]).toStrictEqual([
        200,
        'http://localhost:3000',
      ]);
    },
  );

  it.each(['/', '/admin/', '/api/ping', '/documents/robot.pdf', '/images/robot.png'])(
    'should let no other site read %s',
    async (file) => {
      const response = await request(file, fromAnotherSite);

      expect(response.headers.get('Access-Control-Allow-Origin')).toBeNull();
    },
  );

  it.each(['/', '/api/ping', '/images/robot.png'])('should let no other site show %s', async (file) => {
    const response = await request(file);

    expect(response.headers.get('Cross-Origin-Resource-Policy')).toBe('same-site');
  });

  it('should allow a POST when the browser of a visitor asks first', async () => {
    const response = await request('/api/start', {
      headers: { 'Access-Control-Request-Method': 'POST', Origin: 'http://localhost:3000' },
      method: 'OPTIONS',
    });

    expect(response.headers.get('Access-Control-Allow-Methods')).toContain('POST');
  });

  // the browser tests of the client play the page under this policy (client/e2e/contentSecurityPolicy.spec.ts)
  it('should send the default security policy of helmet with a page', async () => {
    const response = await request('/');

    expect(response.headers.get('Content-Security-Policy')?.split(';')).toStrictEqual([
      "default-src 'self'",
      "base-uri 'self'",
      "font-src 'self' https: data:",
      "form-action 'self'",
      "frame-ancestors 'self'",
      "img-src 'self' data:",
      "object-src 'none'",
      "script-src 'self'",
      "script-src-attr 'none'",
      "style-src 'self' https: 'unsafe-inline'",
      'upgrade-insecure-requests',
    ]);
  });

  // they take the policy from the helmet of the root: upgrading the API alone would leave them on the old one
  it('should use the same version of helmet as the browser tests', () => {
    const { helmet } = apiManifest.dependencies;
    const rootManifest: unknown = JSON.parse(readFileSync(new URL('../../../package.json', import.meta.url), 'utf8'));

    expect(rootManifest).toMatchObject({ devDependencies: { helmet } });
  });

  it('should give the routes the JSON of a request', async () => {
    const response = await request('/api/start', {
      body: '{"language":"en"}',
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
    });

    expect(await response.json()).toMatchObject({ body: { language: 'en' } });
  });

  // where no proxy writes this header, anyone can
  it('should not trust the address that a request claims when no proxy is in front of the API', async () => {
    const response = await request('/api/ping', { headers: { 'X-Forwarded-For': '203.0.113.7' } });

    expect(await response.json()).toMatchObject({ ip: '127.0.0.1' });
  });
});
