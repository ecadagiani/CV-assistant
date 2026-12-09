/**
 * The middlewares of the admin router: cookie reading, same-origin writes, and the error middleware
 * behind asyncHandler, served by Express and called with fetch.
 */
import express from 'express';
import { describe, expect, it } from 'vitest';

import { useRouter } from '../../../test/helpers/httpServer.ts';
import { logError } from '../../utils/logger/index.ts';
import { asyncHandler, handleAdminError, readCookie, sameOriginWrites } from './middlewares.ts';

const router = express.Router();
router.use(sameOriginWrites);
router.all('/echo', (_req, res) => {
  res.status(204).end();
});
router.get(
  '/fail',
  asyncHandler(() => Promise.reject(new Error('Mongo down'))),
);
router.get(
  '/fail-with-value',
  // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- a rejection that is not an Error
  asyncHandler(() => Promise.reject('not an error')),
);
router.use(handleAdminError);
const request = useRouter(router);

describe('readCookie', () => {
  it.each([
    ['admin_session=abc', 'abc'],
    ['theme=dark; admin_session=abc; lang=fr', 'abc'],
    ['theme=dark;admin_session=a%2Bb', 'a+b'],
    ['admin_session=%E0%A4%A', '%E0%A4%A'],
    ['not_admin_session=abc', undefined],
    ['admin_session', undefined],
    ['', undefined],
    [undefined, undefined],
  ])('reads %o as %o', (header, expected) => {
    expect(readCookie(header, 'admin_session')).toBe(expected);
  });
});

describe('sameOriginWrites', () => {
  // the server listens on 127.0.0.1: fetch sends Host 127.0.0.1:<port>
  it.each(['GET', 'HEAD'])('lets a %s from another origin through', async (method) => {
    const response = await request('/echo', { headers: { origin: 'https://attacker.example' }, method });

    expect(response.status).toBe(204);
  });

  it.each(['POST', 'PATCH', 'PUT', 'DELETE'])('lets a %s without Origin through', async (method) => {
    expect((await request('/echo', { method })).status).toBe(204);
  });

  it.each([
    ['another host', 'https://attacker.example'],
    ['the same host on another port', 'http://127.0.0.1:1'],
    ['an opaque origin', 'null'],
  ])('refuses with 403 a POST from %s, and logs it', async (_case, origin) => {
    const response = await request('/echo', { headers: { origin }, method: 'POST' });

    expect(response.status).toBe(403);
    expect(await response.json()).toStrictEqual({ error: 'Cross-origin request refused' });
    expect(logError).toHaveBeenCalledWith({}, expect.stringContaining(`Admin request refused: Origin ${origin}`));
  });

  it('lets a POST from the host of the page through, like the admin dev server behind its proxy', async () => {
    const probe = await request('/echo', { headers: { origin: 'https://attacker.example' }, method: 'POST' });
    expect(probe.status).toBe(403);
    // the host fetch sent is in the URL the test server answers on
    const host = new URL(probe.url).host;

    const response = await request('/echo', { headers: { origin: `http://${host}` }, method: 'POST' });

    expect(response.status).toBe(204);
  });
});

describe('asyncHandler and handleAdminError', () => {
  it('answers 500 with the message of a rejected handler, and logs it', async () => {
    const response = await request('/fail');

    expect(response.status).toBe(500);
    expect(await response.json()).toStrictEqual({ error: 'Mongo down' });
    expect(logError).toHaveBeenCalledWith({ withStdOut: true }, 'Admin route error: GET /fail', expect.any(Error));
  });

  it('answers 500 with a generic message for a rejection that is not an Error', async () => {
    const response = await request('/fail-with-value');

    expect(await response.json()).toStrictEqual({ error: 'Internal error' });
  });

  it('keeps serving after an error', async () => {
    await request('/fail');

    expect((await request('/echo')).status).toBe(204);
  });
});
