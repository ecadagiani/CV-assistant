/** Which answers carry the CORS headers: the app with fake routes, on the files of a temporary folder. */
import type { RequestHandler } from 'express';

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { useApp } from '../../../test/helpers/httpServer.ts';
import createApp from './index.ts';

vi.mock('../../routes/index.ts', () => {
  const router: RequestHandler = (_req, res) => {
    res.send('pong');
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
});
