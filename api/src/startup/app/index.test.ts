/** What the app adds to every answer, and gives to the routes: with fake ones, on the files of a temporary folder. */
import type { RequestHandler } from 'express';

import helmet from 'helmet';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import apiManifest from '../../../package.json' with { type: 'json' };
import { useApp } from '../../../test/helpers/httpServer.ts';
import { readJson } from '../../utils/files/index.ts';
import createApp from './index.ts';

vi.mock('../../routes/index.ts', () => {
  /** Says what the routes read of a request. */
  const router: RequestHandler = ({ body, ip }, res) => {
    res.json({ body: body as unknown, ip });
  };
  return { default: router };
});

const FRONT_URL = 'http://localhost:3000'; // set in vitest.config.ts
const FILES = [
  'admin-build/index.html',
  'client-build/assets/letters.woff2',
  'client-build/index.html',
  'resources.fixtures/documents/robot.pdf',
  'resources.fixtures/images/robot.png',
];

// the app reads its files from the folder it starts in
const startFolder = process.cwd();
const folder = mkdtempSync(path.join(tmpdir(), 'app-'));

beforeAll(() => {
  /* eslint-disable security/detect-non-literal-fs-filename -- the files of this test, in its own folder */
  for (const file of FILES) {
    mkdirSync(path.join(folder, path.dirname(file)), { recursive: true });
    writeFileSync(path.join(folder, file), 'content');
  }
  /* eslint-enable security/detect-non-literal-fs-filename */
  process.chdir(folder);
});

afterAll(() => {
  process.chdir(startFolder);
  rmSync(folder, { recursive: true });
});

const request = useApp(createApp);

describe('the app', () => {
  it.each(['/', '/assets/letters.woff2', '/admin/'])(
    'answers %s the same to every origin, so that a browser asks for it once',
    async (file) => {
      const response = await request(file, { headers: { Origin: FRONT_URL } });

      expect(response.status).toBe(200);
      expect(response.headers.get('Vary')).toBeNull();
      expect(response.headers.get('Access-Control-Allow-Origin')).toBeNull();
    },
  );

  it.each(['/api/ping', '/documents/robot.pdf', '/images/robot.png'])(
    'lets the client read %s from its own origin, and no other site',
    async (file) => {
      const response = await request(file, { headers: { Origin: FRONT_URL } });
      expect(response.status).toBe(200);
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe(FRONT_URL);

      const other = await request(file, { headers: { Origin: 'https://example.com' } });
      expect(other.headers.get('Access-Control-Allow-Origin')).toBeNull();
    },
  );

  it('answers the preflight request that a browser sends before a POST to the API', async () => {
    const response = await request('/api/start', {
      headers: { 'Access-Control-Request-Method': 'POST', Origin: FRONT_URL },
      method: 'OPTIONS',
    });

    expect(response.status).toBe(204);
    expect(response.headers.get('Access-Control-Allow-Methods')).toContain('POST');
  });

  it.each(['/', '/api/ping', '/images/robot.png'])('lets no other site show %s', async (file) => {
    const response = await request(file);

    expect(response.headers.get('Cross-Origin-Resource-Policy')).toBe('same-site');
  });

  // the browser tests of the client play the page under them (client/e2e/contentSecurityPolicy.spec.ts)
  it('sends the directives of helmet as its Content-Security-Policy, with none of its own', async () => {
    const response = await request('/');

    const directives = Object.entries(helmet.contentSecurityPolicy.getDefaultDirectives());
    expect(response.headers.get('Content-Security-Policy')?.split(';')).toStrictEqual(
      directives.map(([name, sources]) => [name, ...sources].join(' ')),
    );
  });

  // the browser tests import the helmet of the root: an upgrade in the API alone would leave them on the old directives
  it('takes these directives from the same version of helmet as the browser tests', () => {
    const { helmet: version } = apiManifest.dependencies;

    expect(readJson('../package.json')).toMatchObject({ devDependencies: { helmet: version } });
  });

  it('gives the routes the JSON of a request', async () => {
    const response = await request('/api/start', {
      body: JSON.stringify({ language: 'en' }),
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
    });

    expect(await response.json()).toMatchObject({ body: { language: 'en' } });
  });

  // anyone can write this header where no proxy does
  it('takes the address of the visitor from the connection, outside production', async () => {
    const response = await request('/api/ping', { headers: { 'X-Forwarded-For': '203.0.113.7' } });

    expect(await response.json()).toMatchObject({ ip: '127.0.0.1' });
  });
});
